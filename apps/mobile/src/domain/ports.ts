import type {
  AuthUser,
  Barangay,
  GoogleAuthIntent,
  GoogleAuthOutcome,
  GoogleSignupInput,
  LoginInput,
  PasswordResetTicket,
  ProfilePhotoUpload,
  ResendSignupCodeResult,
  ResetPasswordInput,
  RestoreResult,
  Session,
  SignupInput,
  SignupResult,
  UpdateProfileInput,
  VerifyResetCodeInput,
  VerifySignupInput,
} from "./auth";
/**
 * Outbound port: everything the app needs from the auth backend.
 * Implemented by the data layer, consumed by the repository.
 */
export interface AuthGateway {
  login(input: LoginInput): Promise<Session>;
  signup(input: SignupInput): Promise<SignupResult>;
  verifySignup(input: VerifySignupInput): Promise<SignupResult>;
  resendSignupCode(verificationToken: string): Promise<ResendSignupCodeResult>;
  /** Starts a password reset; resolves with the opaque ticket (null for unknown emails). */
  requestPasswordReset(email: string): Promise<PasswordResetTicket>;
  verifyResetCode(input: VerifyResetCodeInput): Promise<void>;
  resendResetCode(resetToken: string): Promise<PasswordResetTicket>;
  resetPassword(input: ResetPasswordInput): Promise<void>;
  fetchMe(token: string): Promise<AuthUser>;
  /** Ends the server-side session (including leftover OAuth cookies). */
  logout(token: string): Promise<void>;
  updateProfile(token: string, input: UpdateProfileInput): Promise<AuthUser>;
  /** Uploads one local profile photo and returns its public URL. */
  uploadProfilePhoto(token: string, photo: ProfilePhotoUpload): Promise<string>;
  fetchBarangays(): Promise<Barangay[]>;
  googleAuthUrl(intent: GoogleAuthIntent, redirectUrl: string): string;
  completeGoogleSignup(input: GoogleSignupInput): Promise<SignupResult>;
}

/**
 * Opens the Google OAuth page in a secure in-app browser and resolves with the
 * deep link the backend redirects to, or `null` when the user dismisses it.
 */
export interface GoogleAuthBrowser {
  /** The scheme URL this build can be reopened with (Expo Go or dev build). */
  readonly redirectUrl: string;
  open(url: string): Promise<string | null>;
}

/** Outbound port for persisting the signed-in session on the device. */
export interface SessionStorage {
  read(): Promise<Session | null>;
  save(session: Session): Promise<void>;
  clear(): Promise<void>;
}

/**
 * Inbound port: the only auth surface the UI layer is allowed to use.
 * Screens and view models depend on this, never on `fetch` or storage.
 */
export interface AuthRepository {
  login(input: LoginInput): Promise<Session>;
  signup(input: SignupInput): Promise<SignupResult>;
  verifySignup(input: VerifySignupInput): Promise<SignupResult>;
  resendSignupCode(verificationToken: string): Promise<ResendSignupCodeResult>;
  /** Starts a password reset; resolves with the opaque ticket (null for unknown emails). */
  requestPasswordReset(email: string): Promise<PasswordResetTicket>;
  verifyResetCode(input: VerifyResetCodeInput): Promise<void>;
  resendResetCode(resetToken: string): Promise<PasswordResetTicket>;
  resetPassword(input: ResetPasswordInput): Promise<void>;
  restoreSession(): Promise<RestoreResult>;
  getCachedUser(): Promise<AuthUser | null>;
  /** The signed-in session token, or null when signed out. */
  getSessionToken(): Promise<string | null>;
  updateProfile(input: UpdateProfileInput): Promise<AuthUser>;
  /** Uploads a local profile photo and returns its public URL. */
  uploadProfilePhoto(photo: ProfilePhotoUpload): Promise<string>;
  signOut(): Promise<void>;
  loadBarangays(): Promise<Barangay[]>;
  /** Runs the Google OAuth browser hand-off and resolves what to show next. */
  startGoogleAuth(intent: GoogleAuthIntent): Promise<GoogleAuthOutcome>;
  completeGoogleSignup(input: GoogleSignupInput): Promise<SignupResult>;
}
