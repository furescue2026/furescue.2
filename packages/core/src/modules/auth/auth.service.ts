import { compare, hash } from "bcryptjs";
import { randomBytes } from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.ts";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../shared/errors.ts";
import { prisma } from "../../db/prisma.ts";
import { writeAuditLog } from "../../shared/audit.ts";
import { requireRole } from "../../shared/authz.ts";
import { buildPageMeta, normalizePagination } from "../../shared/pagination.ts";
import type { Actor, Paginated } from "../../shared/types.ts";
import {
  AuthRepository,
  authRepository,
  type UserWithAdminList,
  type UserWithAdminRelations,
  type UserWithRole,
} from "./auth.repository.ts";
import type {
  AdminUserDetail,
  AdminUserRow,
  AuthSession,
  AuthUser,
  JwtPayload,
  ListUsersQuery,
  LoginInput,
  OAuthRegisterInput,
  RegisterInput,
  RegistrationResult,
  UpdateAccountProfileInput,
} from "./auth.types.ts";

const SALT_ROUNDS = 12;

/** Shared so the web signup flow can stow a hashed password while it waits for email verification. */
export function hashPassword(password: string): Promise<string> {
  return hash(password, SALT_ROUNDS);
}

function toAuthUser(user: UserWithRole): AuthUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    middleName: user.middleName,
    lastName: user.lastName,
    fullName: [user.firstName, user.middleName, user.lastName].filter(Boolean).join(" "),
    phoneNumber: user.phoneNumber,
    role: user.role.roleName,
    accountStatus: user.accountStatus,
    barangayId: user.barangayId,
    profilePhotoUrl: user.profilePhotoUrl,
    createdAt: user.createdAt,
  };
}

function toAdminUserRow(
  user: UserWithAdminList | UserWithAdminRelations,
): AdminUserRow {
  return {
    id: user.id,
    fullName: [user.firstName, user.middleName, user.lastName].filter(Boolean).join(" "),
    email: user.email,
    phoneNumber: user.phoneNumber,
    role: user.role.roleName,
    accountStatus: user.accountStatus,
    barangay: user.barangay?.name ?? null,
    profilePhotoUrl: user.profilePhotoUrl,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

function signAccessToken(user: AuthUser): string {
  const payload: JwtPayload = { sub: user.id, role: user.role, type: "access" };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
    issuer: env.APP_NAME,
  });
}

function buildSession(user: UserWithRole): AuthSession {
  if (user.accountStatus === "pending") {
    throw new ForbiddenError(
      "Your rescuer account is waiting for admin approval. You can sign in once it is approved.",
    );
  }
  if (user.accountStatus !== "active") {
    throw new ForbiddenError("This account is not active. Contact an administrator.");
  }
  const authUser = toAuthUser(user);
  return { token: signAccessToken(authUser), expiresIn: env.JWT_EXPIRES_IN, user: authUser };
}

function buildRegistrationResult(user: UserWithRole): RegistrationResult {
  if (user.accountStatus === "pending") {
    return { status: "pending", user: toAuthUser(user), session: null };
  }
  return { status: "active", user: toAuthUser(user), session: buildSession(user) };
}

/** Rescuers need an admin's approval; residents are active immediately. */
function initialStatus(roleName: string): "pending" | "active" {
  return roleName === "rescuer" ? "pending" : "active";
}

async function notifyAdminsOfPendingRescuer(user: UserWithRole): Promise<void> {
  const admins = await prisma.user.findMany({
    where: {
      deletedAt: null,
      accountStatus: "active",
      role: { roleName: "admin" },
    },
    select: { id: true },
  });

  if (admins.length === 0) return;

  await prisma.notification.createMany({
    data: admins.map((admin) => ({
      recipientUserId: admin.id,
      notificationType: "system" as const,
      title: "New rescuer awaiting approval",
      body: `${user.firstName} ${user.lastName} applied as a rescuer.`,
      referenceType: "user",
      referenceId: user.id,
    })),
  });
}

export function verifyAccessToken(token: string): JwtPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { issuer: env.APP_NAME });
    if (typeof decoded === "string" || decoded.type !== "access") {
      throw new UnauthorizedError("Invalid access token");
    }
    return decoded as JwtPayload;
  } catch {
    throw new UnauthorizedError("Invalid or expired access token");
  }
}

export class AuthService {
  constructor(private readonly repo: AuthRepository = authRepository) {}

  async register(input: RegisterInput): Promise<RegistrationResult> {
    const passwordHash = await hashPassword(input.password);
    return this.createAccount(input, passwordHash);
  }

  /**
   * Creates the account after the email verification code has been confirmed.
   * The caller passes the already-hashed password that travelled in the
   * short-lived verification cookie.
   */
  async registerVerified(
    input: Omit<RegisterInput, "password">,
    passwordHash: string,
  ): Promise<RegistrationResult> {
    return this.createAccount(input, passwordHash);
  }

  async isEmailTaken(email: string): Promise<boolean> {
    return (await this.repo.findByEmail(email)) !== null;
  }

  /** Minimal account info for sending a password-reset code. */
  async findPasswordResetTarget(
    email: string,
  ): Promise<{ id: string; email: string; firstName: string } | null> {
    const user = await this.repo.findByEmail(email);
    if (!user || user.deletedAt) return null;
    return { id: user.id, email: user.email, firstName: user.firstName };
  }

  /** Replaces the password after the emailed reset code was confirmed. */
  async resetPassword(userId: string, newPassword: string): Promise<void> {
    const user = await this.repo.findById(userId);
    if (!user) throw new NotFoundError("Account");

    const passwordHash = await hashPassword(newPassword);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await writeAuditLog(tx, {
        userId,
        action: "reset_password",
        entityType: "user",
        entityId: userId,
        newValue: { resetAt: new Date().toISOString() },
      });
    });
  }

  private async createAccount(
    input: Omit<RegisterInput, "password">,
    passwordHash: string,
  ): Promise<RegistrationResult> {
    const existing = await this.repo.findByEmail(input.email);
    if (existing) {
      throw new ConflictError("An account with this email already exists");
    }

    const roleName = input.role ?? "community_user";
    const role = await this.repo.findRoleByName(roleName);
    if (!role) throw new Error(`Role "${roleName}" is not seeded`);

    const accountStatus = initialStatus(roleName);
    const user = await this.repo.create({
      roleId: role.id,
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      middleName: input.middleName,
      lastName: input.lastName,
      phoneNumber: input.phoneNumber,
      barangayId: input.barangayId,
      accountStatus,
    });

    await writeAuditLog(prisma, {
      userId: user.id,
      action: "register",
      entityType: "user",
      entityId: user.id,
      newValue: { email: user.email, role: roleName, status: accountStatus },
    });

    if (accountStatus === "pending") await notifyAdminsOfPendingRescuer(user);

    return buildRegistrationResult(user);
  }

  /**
   * Google has already verified the email. If a local account with that email
   * exists, sign in; otherwise create it with a random password that is never
   * exposed (the user authenticates with Google).
   */
  async registerOAuth(input: OAuthRegisterInput): Promise<RegistrationResult> {
    const existing = await this.repo.findByEmail(input.email);
    if (existing) {
      // A manual signup confirmed by Google: trust Google's verified email.
      return buildRegistrationResult(existing);
    }

    const roleName = input.role ?? "community_user";
    const role = await this.repo.findRoleByName(roleName);
    if (!role) throw new Error(`Role "${roleName}" is not seeded`);

    const accountStatus = initialStatus(roleName);
    const passwordHash = await hash(randomBytes(32).toString("base64url"), SALT_ROUNDS);
    const user = await this.repo.create({
      roleId: role.id,
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      middleName: input.middleName,
      lastName: input.lastName,
      phoneNumber: input.phoneNumber,
      barangayId: input.barangayId,
      accountStatus,
    });

    await writeAuditLog(prisma, {
      userId: user.id,
      action: "register_oauth",
      entityType: "user",
      entityId: user.id,
      newValue: { email: user.email, role: roleName, provider: "google", status: accountStatus },
    });

    if (accountStatus === "pending") await notifyAdminsOfPendingRescuer(user);

    return buildRegistrationResult(user);
  }

  /** Existing account for a Google email, including pending rescuers. */
  async findRegistrationByEmail(email: string): Promise<RegistrationResult | null> {
    const user = await this.repo.findByEmail(email);
    if (!user) return null;
    return buildRegistrationResult(user);
  }

  async login(input: LoginInput): Promise<AuthSession> {
    const user = await this.repo.findByEmail(input.email);
    // Constant-ish response to avoid account enumeration.
    if (!user || !(await compare(input.password, user.passwordHash))) {
      throw new UnauthorizedError("Invalid email or password");
    }
    if (user.accountStatus !== "active") {
      throw new ForbiddenError("This account is not active. Contact an administrator.");
    }

    await this.repo.touchLastLogin(user.id);
    return buildSession(user);
  }

  async me(userId: string): Promise<AuthUser> {
    const user = await this.repo.findById(userId);
    if (!user) throw new UnauthorizedError("Account no longer exists");
    return toAuthUser(user);
  }

  /**
   * Updates the fields a signed-in user owns. Email, role, and account status
   * stay under admin control.
   */
  async updateProfile(
    userId: string,
    input: UpdateAccountProfileInput,
  ): Promise<AuthUser> {
    const user = await this.repo.findById(userId);
    if (!user) throw new UnauthorizedError("Account no longer exists");

    const data: {
      firstName?: string;
      middleName?: string | null;
      lastName?: string;
      phoneNumber?: string | null;
      barangayId?: number | null;
      profilePhotoUrl?: string | null;
    } = {};

    if (input.firstName !== undefined) data.firstName = input.firstName;
    if (input.middleName !== undefined) {
      data.middleName = input.middleName?.trim() || null;
    }
    if (input.lastName !== undefined) data.lastName = input.lastName;
    if (input.phoneNumber !== undefined) {
      data.phoneNumber = input.phoneNumber?.trim() || null;
    }
    if (input.barangayId !== undefined) data.barangayId = input.barangayId;
    if (input.profilePhotoUrl !== undefined) {
      data.profilePhotoUrl = input.profilePhotoUrl?.trim() || null;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id: userId },
        data,
        include: { role: true },
      });
      await writeAuditLog(tx, {
        userId,
        action: "update_profile",
        entityType: "user",
        entityId: userId,
        oldValue: {
          firstName: user.firstName,
          middleName: user.middleName,
          lastName: user.lastName,
          phoneNumber: user.phoneNumber,
          barangayId: user.barangayId,
          profilePhotoUrl: user.profilePhotoUrl,
        },
        newValue: {
          firstName: row.firstName,
          middleName: row.middleName,
          lastName: row.lastName,
          phoneNumber: row.phoneNumber,
          barangayId: row.barangayId,
          profilePhotoUrl: row.profilePhotoUrl,
        },
      });
      return row;
    });

    return toAuthUser(updated);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.repo.findById(userId);
    if (!user) throw new UnauthorizedError();
    if (!(await compare(currentPassword, user.passwordHash))) {
      throw new UnauthorizedError("Current password is incorrect");
    }

    const passwordHash = await hash(newPassword, SALT_ROUNDS);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await writeAuditLog(tx, {
        userId,
        action: "change_password",
        entityType: "user",
        entityId: userId,
        newValue: { changedAt: new Date().toISOString() },
      });
    });
  }

  /** Admin queue: rescuers waiting for access. */
  async listPendingRescuers(): Promise<AuthUser[]> {
    const users = await this.repo.listPendingByRole("rescuer");
    return users.map(toAuthUser);
  }

  /** Active rescuers who can be assigned to a verified report. */
  async listActiveRescuers(): Promise<AuthUser[]> {
    const users = await this.repo.listActiveByRole("rescuer");
    return users.map(toAuthUser);
  }

  /** Paginated account directory for the admin users page. */
  async listUsers(query: ListUsersQuery): Promise<Paginated<AdminUserRow>> {
    const pagination = normalizePagination(query);
    const { rows, total } = await this.repo.listUsers(
      {
        search: query.search,
        role: query.role,
        status: query.status,
        barangayId: query.barangayId,
      },
      pagination,
    );

    return {
      items: rows.map(toAdminUserRow),
      meta: buildPageMeta(total, pagination),
    };
  }

  /** Every account once for the admin users page (no pagination round trips). */
  async listAllUsers(): Promise<AdminUserRow[]> {
    const rows = await this.repo.listAllUsers();
    return rows.map(toAdminUserRow);
  }

  async getUserDetail(id: string): Promise<AdminUserDetail> {
    const user = await this.repo.findAdminById(id);
    if (!user) throw new NotFoundError("Account");

    return {
      ...toAdminUserRow(user),
      counts: {
        reports: user._count.reports,
        verifiedReports: user._count.verifiedReports,
        rescues: user._count.rescueAssignments,
        adoptionRequests: user._count.adoptionRequests,
      },
    };
  }

  /**
   * Suspend, reactivate, or deactivate an account. Admins cannot lock
   * themselves out, and the last active admin is protected.
   */
  async setAccountStatus(
    actor: Actor | undefined,
    userId: string,
    status: "active" | "suspended" | "deactivated",
  ): Promise<AdminUserRow> {
    const admin = requireRole(actor, "admin");
    const user = await this.repo.findAdminById(userId);
    if (!user) throw new NotFoundError("Account");

    if (user.id === admin.userId) {
      throw new ForbiddenError("You cannot change your own account status");
    }

    if (
      user.role.roleName === "admin" &&
      status !== "active" &&
      (await this.repo.countActiveAdmins()) <= 1
    ) {
      throw new ConflictError("The last active admin cannot be suspended or deactivated");
    }

    await this.repo.setAccountStatus(userId, status);

    await writeAuditLog(prisma, {
      userId: admin.userId,
      action: `account_${status}`,
      entityType: "user",
      entityId: user.id,
      oldValue: { status: user.accountStatus },
      newValue: { status },
    });

    if (status !== "active") {
      await prisma.notification.create({
        data: {
          recipientUserId: user.id,
          notificationType: "system",
          title: status === "suspended" ? "Account suspended" : "Account deactivated",
          body:
            status === "suspended"
              ? "Your account has been suspended. Contact an administrator for assistance."
              : "Your account has been deactivated.",
          referenceType: "user",
          referenceId: user.id,
        },
      });
    }

    const updated = await this.repo.findAdminById(userId);
    if (!updated) throw new NotFoundError("Account");
    return toAdminUserRow(updated);
  }

  async approveRescuer(actorRole: string, userId: string): Promise<AuthUser> {
    if (actorRole !== "admin") {
      throw new ForbiddenError("Only administrators can approve rescuer accounts");
    }

    const user = await this.repo.findById(userId);
    if (!user) throw new NotFoundError("Account");
    if (user.role.roleName !== "rescuer") {
      throw new ForbiddenError("Only rescuer accounts can be approved here");
    }

    const approved = await this.repo.setAccountStatus(userId, "active");

    await writeAuditLog(prisma, {
      userId: user.id,
      action: "approve_rescuer",
      entityType: "user",
      entityId: user.id,
      newValue: { status: "active" },
    });

    await prisma.notification.create({
      data: {
        recipientUserId: user.id,
        notificationType: "system",
        title: "Rescuer account approved",
        body: "Your rescuer access has been approved. You can now sign in and accept rescue assignments.",
        referenceType: "user",
        referenceId: user.id,
      },
    });

    return toAuthUser(approved);
  }
}

export const authService = new AuthService();
