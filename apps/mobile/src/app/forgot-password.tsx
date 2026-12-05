import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PawMark, Wordmark } from "@/components/brand";
import { ArrowUpRightIcon, CheckIcon, EyeIcon } from "@/components/icons";
import { Brand, FontFamily } from "@/constants/theme";
import { useForgotPasswordViewModel } from "@/features/auth/useForgotPasswordViewModel";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [focused, setFocused] = useState<string | null>(null);

  const {
    step,
    email,
    setEmail,
    code,
    setCode,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    setShowPassword,
    showConfirm,
    setShowConfirm,
    strength,
    passwordsMatch,
    showMismatch,
    pending,
    resending,
    formError,
    message,
    sendCode,
    verifyCode,
    resendCode,
    resetPassword,
    editEmail,
  } = useForgotPasswordViewModel();

  const goBack = () => {
    Keyboard.dismiss();
    if (step === "email" || step === "done") {
      router.replace("/login");
      return;
    }
    if (step === "password") {
      editEmail();
      return;
    }
    editEmail();
  };

  const header = {
    email: {
      title: "Reset your",
      accent: "password.",
      body: "Enter the email you signed up with and we'll send a 6-digit code to verify it's you.",
    },
    code: {
      title: "Check your",
      accent: "email.",
      body: `We sent a code to ${email.trim()}. Enter it below to continue.`,
    },
    password: {
      title: "Choose a new",
      accent: "password.",
      body: "Your code is verified. Pick a strong password you haven't used before.",
    },
    done: {
      title: "Password",
      accent: "changed.",
      body: "You can now sign in to FuRescue with your new password.",
    },
  }[step];

  const primaryLabel = {
    email: "Send verification code",
    code: "Verify code",
    password: "Change password",
    done: "Back to log in",
  }[step];

  const primaryPending = pending;

  const handlePrimary = () => {
    Keyboard.dismiss();
    setFocused(null);
    if (step === "email") void sendCode();
    else if (step === "code") void verifyCode();
    else if (step === "password") void resetPassword();
    else router.replace("/login");
  };

  return (
    <View style={styles.root}>
      <View pointerEvents="none" style={styles.glow} />

      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.topBar}>
              <View style={styles.brand}>
                <PawMark size={32} />
                <Wordmark size={18} />
              </View>
              <Pressable
                onPress={() => router.replace("/login")}
                hitSlop={12}
                style={({ pressed }) => pressed && styles.pressed}
                accessibilityRole="button"
              >
                <Text style={styles.topLink}>Back to log in</Text>
              </Pressable>
            </View>

            <View style={styles.form}>
              <Text style={styles.eyebrow}>Account recovery</Text>
              <Text style={styles.title} maxFontSizeMultiplier={1.15}>
                {header.title}
                {"\n"}
                <Text style={styles.titleAccent}>{header.accent}</Text>
              </Text>
              <Text style={styles.body}>{header.body}</Text>

              {step === "email" ? (
                <View style={styles.field}>
                  <Text style={styles.label}>Email</Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setFocused("email")}
                    onBlur={() => setFocused(null)}
                    onSubmitEditing={handlePrimary}
                    placeholder="you@example.com"
                    placeholderTextColor="rgba(16, 36, 26, 0.35)"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    returnKeyType="go"
                    editable={!pending}
                    selectionColor={Brand.clay}
                    style={[
                      styles.input,
                      focused === "email" && styles.inputFocused,
                    ]}
                  />
                </View>
              ) : null}

              {step === "code" ? (
                <>
                  <View style={styles.field}>
                    <Text style={styles.label}>Verification code</Text>
                    <TextInput
                      value={code}
                      onChangeText={(value) =>
                        setCode(value.replace(/\D/g, "").slice(0, 6))
                      }
                      onFocus={() => setFocused("code")}
                      onBlur={() => setFocused(null)}
                      onSubmitEditing={handlePrimary}
                      placeholder="123456"
                      placeholderTextColor="rgba(16, 36, 26, 0.3)"
                      keyboardType="number-pad"
                      maxLength={6}
                      autoComplete="one-time-code"
                      textContentType="oneTimeCode"
                      editable={!pending}
                      selectionColor={Brand.clay}
                      style={[
                        styles.input,
                        styles.codeInput,
                        focused === "code" && styles.inputFocused,
                      ]}
                    />
                  </View>

                  <Pressable
                    onPress={resendCode}
                    disabled={resending}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.resend,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.resendText}>
                      {resending
                        ? "Sending..."
                        : "Didn't get a code? Send a new one"}
                    </Text>
                  </Pressable>
                </>
              ) : null}

              {step === "password" ? (
                <>
                  <View style={styles.verified}>
                    <CheckIcon size={14} color={Brand.moss} strokeWidth={3} />
                    <Text style={styles.verifiedText}>
                      Code verified. Choose your new password.
                    </Text>
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>New password</Text>
                    <View style={styles.passwordWrap}>
                      <TextInput
                        value={newPassword}
                        onChangeText={setNewPassword}
                        onFocus={() => setFocused("password")}
                        onBlur={() => setFocused(null)}
                        placeholder="Create a strong password"
                        placeholderTextColor="rgba(16, 36, 26, 0.35)"
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="new-password"
                        textContentType="newPassword"
                        editable={!pending}
                        selectionColor={Brand.clay}
                        style={[
                          styles.input,
                          styles.passwordInput,
                          focused === "password" && styles.inputFocused,
                        ]}
                      />
                      <Pressable
                        onPress={() => setShowPassword((value) => !value)}
                        hitSlop={8}
                        style={({ pressed }) => [
                          styles.reveal,
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        <EyeIcon hidden={showPassword} />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>Confirm new password</Text>
                    <View style={styles.passwordWrap}>
                      <TextInput
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        onFocus={() => setFocused("confirm")}
                        onBlur={() => setFocused(null)}
                        placeholder="Re-enter your password"
                        placeholderTextColor="rgba(16, 36, 26, 0.35)"
                        secureTextEntry={!showConfirm}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="new-password"
                        textContentType="newPassword"
                        editable={!pending}
                        selectionColor={Brand.clay}
                        style={[
                          styles.input,
                          styles.passwordInput,
                          focused === "confirm" && styles.inputFocused,
                          confirmPassword.length > 0 &&
                            (passwordsMatch
                              ? styles.inputValid
                              : styles.inputInvalid),
                        ]}
                      />
                      <Pressable
                        onPress={() => setShowConfirm((value) => !value)}
                        hitSlop={8}
                        style={({ pressed }) => [
                          styles.reveal,
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={
                          showConfirm ? "Hide password" : "Show password"
                        }
                      >
                        <EyeIcon hidden={showConfirm} />
                      </Pressable>
                    </View>
                    <Text
                      style={[
                        styles.matchNote,
                        showMismatch && styles.matchNoteError,
                      ]}
                    >
                      {confirmPassword.length > 0
                        ? passwordsMatch
                          ? "Passwords match"
                          : "Passwords do not match"
                        : " "}
                    </Text>
                  </View>

                  <View style={styles.strengthCard}>
                    <View style={styles.strengthTop}>
                      <View style={styles.strengthBars}>
                        {[0, 1, 2, 3, 4].map((index) => (
                          <View
                            key={index}
                            style={[
                              styles.strengthBar,
                              index < strength.score && styles.strengthBarOn,
                              index < strength.score &&
                                strength.level === "moderate" &&
                                styles.strengthBarModerate,
                            ]}
                          />
                        ))}
                      </View>
                      <Text
                        style={[
                          styles.strengthLabel,
                          strength.level === "strong" &&
                            styles.strengthLabelStrong,
                        ]}
                      >
                        {strength.level === "empty" ? "Strength" : strength.level}
                      </Text>
                    </View>
                    <Text style={styles.strengthRules}>
                      8+ characters · uppercase and lowercase · number · symbol
                    </Text>
                  </View>
                </>
              ) : null}

              {step === "done" ? (
                <View style={styles.doneBanner}>
                  <View style={styles.doneIcon}>
                    <CheckIcon size={16} color={Brand.paper} strokeWidth={3} />
                  </View>
                  <Text style={styles.doneText}>
                    Your password has been changed. Sign in with your new
                    password to continue.
                  </Text>
                </View>
              ) : null}

              {formError ? (
                <View style={styles.alert} accessibilityRole="alert">
                  <Text style={styles.alertText}>{formError}</Text>
                </View>
              ) : null}

              {message ? (
                <View style={styles.notice} accessibilityRole="alert">
                  <Text style={styles.noticeText}>{message}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={handlePrimary}
                disabled={primaryPending}
                accessibilityRole="button"
                accessibilityLabel={primaryLabel}
                style={({ pressed }) => [
                  styles.cta,
                  pressed && styles.ctaPressed,
                  primaryPending && styles.ctaDisabled,
                ]}
              >
                {primaryPending ? (
                  <ActivityIndicator color={Brand.paper} />
                ) : (
                  <>
                    <Text style={styles.ctaText}>{primaryLabel}</Text>
                    <View style={styles.ctaIcon}>
                      <ArrowUpRightIcon />
                    </View>
                  </>
                )}
              </Pressable>

              {step === "code" ? (
                <Pressable
                  onPress={goBack}
                  style={({ pressed }) => [
                    styles.footRow,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.footLink}>Use a different email</Text>
                </Pressable>
              ) : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.paper,
    overflow: "hidden",
  },
  glow: {
    position: "absolute",
    top: -120,
    right: -110,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "rgba(31, 122, 77, 0.06)",
  },
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  topBar: {
    height: 64,
    paddingHorizontal: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  topLink: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Brand.ink55,
  },
  pressed: {
    opacity: 0.55,
  },
  form: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  eyebrow: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    letterSpacing: 1.45,
    textTransform: "uppercase",
    color: Brand.clay,
  },
  title: {
    marginTop: 16,
    fontFamily: FontFamily.display,
    fontSize: 44,
    lineHeight: 42,
    letterSpacing: -1.5,
    color: Brand.ink,
  },
  titleAccent: {
    fontFamily: FontFamily.displayItalic,
    color: Brand.clay,
  },
  body: {
    marginTop: 14,
    maxWidth: 400,
    fontFamily: FontFamily.sans,
    fontSize: 15,
    lineHeight: 24,
    color: Brand.ink70,
  },
  field: {
    marginTop: 20,
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    letterSpacing: 1.35,
    textTransform: "uppercase",
    color: Brand.ink55,
  },
  input: {
    marginTop: 8,
    height: 50,
    width: "100%",
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    fontFamily: FontFamily.sans,
    fontSize: 15,
    color: Brand.ink,
  },
  inputFocused: {
    borderColor: Brand.clay,
    backgroundColor: "#fbfefc",
  },
  inputValid: {
    borderColor: "rgba(31, 122, 77, 0.55)",
  },
  inputInvalid: {
    borderColor: "rgba(192, 84, 63, 0.55)",
  },
  codeInput: {
    height: 58,
    textAlign: "center",
    fontFamily: FontFamily.medium,
    fontSize: 24,
    letterSpacing: 10,
  },
  passwordWrap: {
    position: "relative",
    justifyContent: "center",
  },
  passwordInput: {
    paddingRight: 52,
  },
  reveal: {
    position: "absolute",
    right: 8,
    bottom: 5,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  resend: {
    marginTop: 16,
    alignItems: "center",
  },
  resendText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: Brand.clay,
  },
  verified: {
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(31, 122, 77, 0.25)",
    backgroundColor: "rgba(31, 122, 77, 0.06)",
  },
  verifiedText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Brand.moss,
  },
  matchNote: {
    marginTop: 6,
    fontFamily: FontFamily.sans,
    fontSize: 11.5,
    color: Brand.moss,
  },
  matchNoteError: {
    color: "#c0543f",
  },
  strengthCard: {
    marginTop: 14,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: "#fbfdfb",
  },
  strengthTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  strengthBars: {
    flex: 1,
    flexDirection: "row",
    gap: 4,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(16, 36, 26, 0.12)",
  },
  strengthBarOn: {
    backgroundColor: Brand.moss,
  },
  strengthBarModerate: {
    backgroundColor: "#b98b2e",
  },
  strengthLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: Brand.ink55,
    minWidth: 52,
    textAlign: "right",
  },
  strengthLabelStrong: {
    color: Brand.moss,
  },
  strengthRules: {
    marginTop: 9,
    fontFamily: FontFamily.sans,
    fontSize: 11,
    lineHeight: 16,
    color: Brand.ink55,
  },
  doneBanner: {
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(31, 122, 77, 0.25)",
    backgroundColor: "rgba(31, 122, 77, 0.06)",
  },
  doneIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Brand.moss,
    alignItems: "center",
    justifyContent: "center",
  },
  doneText: {
    flex: 1,
    fontFamily: FontFamily.sans,
    fontSize: 13,
    lineHeight: 19,
    color: Brand.ink70,
  },
  alert: {
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(180, 35, 24, 0.28)",
    backgroundColor: "rgba(180, 35, 24, 0.07)",
  },
  alertText: {
    fontFamily: FontFamily.sans,
    fontSize: 13,
    lineHeight: 19,
    color: "#8f2318",
  },
  notice: {
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(31, 122, 77, 0.25)",
    backgroundColor: "rgba(31, 122, 77, 0.06)",
  },
  noticeText: {
    fontFamily: FontFamily.sans,
    fontSize: 13,
    lineHeight: 19,
    color: Brand.moss,
  },
  cta: {
    marginTop: 24,
    height: 52,
    borderRadius: 999,
    paddingLeft: 22,
    paddingRight: 7,
    backgroundColor: Brand.ink,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ctaPressed: {
    backgroundColor: Brand.moss,
  },
  ctaDisabled: {
    opacity: 0.75,
  },
  ctaText: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: Brand.paper,
    letterSpacing: 0.1,
  },
  ctaIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Brand.paper10,
    alignItems: "center",
    justifyContent: "center",
  },
  footRow: {
    marginTop: 16,
    alignItems: "center",
  },
  footLink: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: Brand.ink,
  },
});
