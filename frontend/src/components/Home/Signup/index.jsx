import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleFilled,
  EditOutlined,
  HomeOutlined,
  LockOutlined,
  MailOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Alert, Button, Form, Input, Select } from "antd";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import Homelayout from "../../../layout/Homelayout";
import http from "../../../utils/http";
import { getAuthRedirectPath } from "../../../utils/authRedirect";
import {
  clearPhoneVerifier,
  clearFirebasePhoneSession,
  isValidPhoneNumber,
  normalizePhoneNumber,
  requestPhoneOtp,
  signInWithGoogle,
} from "../../../utils/firebasePhoneAuth";
import { useLanguage } from "../../../context/LanguageContextCore";

const { Item } = Form;

const Signup = () => {
  const [signupForm] = Form.useForm();
  const [stage, setStage] = useState("details");
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [signupDetails, setSignupDetails] = useState(null);
  const [phone, setPhone] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [verificationMethod, setVerificationMethod] = useState("");
  const [emailResendAfter, setEmailResendAfter] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const verifierRef = useRef(null);
  const recaptchaRef = useRef(null);
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const initialRole = params.get("role") === "owner" ? "owner" : "tenant";
  const selectedRole = Form.useWatch("role", signupForm) || initialRole;
  const { t } = useLanguage();

  useEffect(() => () => clearPhoneVerifier(verifierRef), []);

  useEffect(() => {
    if (!emailResendAfter) return undefined;
    const timer = setTimeout(
      () => setEmailResendAfter((seconds) => seconds - 1),
      1000
    );
    return () => clearTimeout(timer);
  }, [emailResendAfter]);

  const continueToVerificationChoice = (values) => {
    setSignupDetails({
      ...values,
      mobile: values.mobile.trim(),
      email: values.email?.trim() || "",
      password: values.password || "",
    });
    setErrorMessage("");
    setVerificationMethod("");
    setConfirmation(null);
    setStage("method");
  };

  const continueWithGoogle = async () => {
    try {
      setLoading(true);
      setErrorMessage("");
      const credential = await signInWithGoogle();
      const idToken = await credential.user.getIdToken();
      const { data } = await http.post("/api/user/google/auth", { idToken });
      if (data.user) {
        sessionStorage.setItem("userInfo", JSON.stringify(data.user));
      }
      return navigate(getAuthRedirectPath(location.state?.from, data.role));
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message ||
          error.message ||
          t("Unable to complete Google sign-in.")
      );
    } finally {
      setLoading(false);
    }
  };

  const choosePhoneVerification = async () => {
    if (!isValidPhoneNumber(signupDetails.mobile)) {
      setErrorMessage(
        t(
          "Enter a valid phone number with country code. Indian 10-digit numbers are also accepted."
        )
      );
      return;
    }

    try {
      setSendingCode(true);
      setErrorMessage("");
      const phoneNumber = normalizePhoneNumber(signupDetails.mobile);
      const result = await requestPhoneOtp(
        phoneNumber,
        recaptchaRef.current,
        verifierRef
      );
      setPhone(phoneNumber);
      setVerificationMethod("phone");
      setConfirmation(result);
      setStage("otp");
      toast.success(t("A verification code has been sent to your phone."));
    } catch (error) {
      setErrorMessage(
        error.message || t("Unable to send the verification code.")
      );
    } finally {
      setSendingCode(false);
    }
  };

  const requestEmailCode = async () => {
    const email = signupDetails?.email?.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMessage(t("Enter a valid email address to verify by email."));
      return;
    }
    if (signupDetails.password.length < 8) {
      setErrorMessage(
        t(
          "Email verification requires a password with at least 8 characters."
        )
      );
      return;
    }

    try {
      setSendingCode(true);
      setErrorMessage("");
      const { data } = await http.post("/api/user/email/signup/request-otp", {
        email,
        fullname: signupDetails.fullname,
      });
      setVerificationMethod("email");
      setStage("otp");
      setEmailResendAfter(60);
      toast.success(data.message);
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message ||
          error.message ||
          t("Unable to send the email verification code.")
      );
    } finally {
      setSendingCode(false);
    }
  };

  const verifyCode = async ({ code }) => {
    try {
      setLoading(true);
      setErrorMessage("");
      let data;
      if (verificationMethod === "phone") {
        const credential = await confirmation.confirm(code.trim());
        const idToken = await credential.user.getIdToken();
        ({ data } = await http.post("/api/user/phone/signup", {
          idToken,
          fullname: signupDetails.fullname,
          email: signupDetails.email || undefined,
          password: signupDetails.password || undefined,
          role: signupDetails.role,
        }));
        await clearFirebasePhoneSession();
      } else {
        ({ data } = await http.post("/api/user/email/signup", {
          email: signupDetails.email,
          code: code.trim(),
          fullname: signupDetails.fullname,
          mobile: signupDetails.mobile,
          password: signupDetails.password,
          role: signupDetails.role,
        }));
      }

      if (data.user) {
        sessionStorage.setItem("userInfo", JSON.stringify(data.user));
      }
      return navigate(getAuthRedirectPath(location.state?.from, data.role));
    } catch (error) {
      if (verificationMethod === "phone") {
        await clearFirebasePhoneSession();
        clearPhoneVerifier(verifierRef);
      }
      setErrorMessage(
        error.response?.data?.message ||
          error.message ||
          t("Unable to create your account.")
      );
    } finally {
      setLoading(false);
    }
  };

  const backToVerificationChoice = () => {
    clearPhoneVerifier(verifierRef);
    setConfirmation(null);
    setVerificationMethod("");
    setErrorMessage("");
    setStage("method");
  };

  const stageStep = stage === "details" ? 1 : stage === "method" ? 2 : 3;

  return (
    <Homelayout centered>
      <section className="mx-auto flex w-full max-w-5xl items-center justify-center px-1 py-2 sm:px-0 sm:py-6 lg:py-8">
        <div className="grid w-full grid-cols-1 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-lg shadow-slate-900/5 sm:rounded-3xl sm:shadow-xl lg:grid-cols-12">
          {/* Top Banner on Mobile / Left Brand Panel on Desktop */}
          <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-teal-800 via-teal-900 to-slate-900 p-5 text-white sm:p-8 lg:col-span-5 lg:p-10">
            {/* Ambient Glow */}
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-teal-400/15 blur-3xl sm:h-56 sm:w-56" />
            <div className="pointer-events-none absolute -bottom-20 -left-16 h-48 w-48 rounded-full bg-emerald-400/10 blur-3xl sm:h-56 sm:w-56" />

            <div className="relative z-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/25 bg-teal-400/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-widest text-teal-200 sm:px-3.5 sm:py-1 sm:text-xs">
                {t("Join Where Is My Room")}
              </span>

              <h1 className="mt-3 text-xl font-bold leading-snug tracking-tight text-white sm:mt-5 sm:text-2xl lg:mt-6 lg:text-3xl">
                {t("Start your next chapter here.")}
              </h1>

              <p className="mt-2 text-xs leading-relaxed text-teal-100/85 sm:mt-3.5 sm:text-sm">
                {t(
                  "Create a renter account to save places and contact owners, or choose owner to publish a room, PG, or flat."
                )}
              </p>
            </div>

            {/* Trust Highlights (hidden on compact mobile to keep form above the fold) */}
            <div className="relative z-10 mt-6 hidden space-y-2.5 border-t border-white/10 pt-5 text-xs text-teal-100/90 sm:block lg:mt-8 lg:space-y-3 lg:pt-6 lg:text-sm">
              <div className="flex items-center gap-2.5">
                <CheckCircleFilled className="shrink-0 text-teal-400" />
                <span>{t("Free to search, shortlist, and message")}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircleFilled className="shrink-0 text-teal-400" />
                <span>{t("List rooms, PGs, or flats in minutes")}</span>
              </div>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="flex flex-col justify-center p-5 sm:p-8 md:p-10 lg:col-span-7 lg:px-12">
            <div className="mx-auto w-full max-w-md">
              {/* Step Indicator */}
              <div className="mb-4 flex items-center gap-2">
                {[1, 2, 3].map((step) => (
                  <div
                    key={step}
                    className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                      step <= stageStep ? "bg-teal-700" : "bg-slate-200"
                    }`}
                  />
                ))}
                <span className="ml-1 text-xs font-semibold text-slate-400">
                  {stageStep}/3
                </span>
              </div>

              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {t("Create account")}
              </h2>
              <p className="mt-1 mb-5 text-xs text-slate-500 sm:mt-1.5 sm:mb-6 sm:text-sm">
                {stage === "details" &&
                  t(
                  "Continue with Google, or create an account with phone or email verification."
                  )}
                {stage === "method" &&
                  t("Choose how you want to verify this account.")}
                {stage === "otp" &&
                  t("Enter the 6-digit verification code to finish setup.")}
              </p>

              {errorMessage && (
                <Alert
                  className="!mb-5 !rounded-xl !text-xs sm:!text-sm"
                  type="error"
                  showIcon
                  message={errorMessage}
                />
              )}

              {/* STEP 1: Account Details */}
              {stage === "details" && (
                <>
                  {selectedRole === "tenant" && (
                    <>
                      <Button
                        block
                        size="large"
                        loading={loading}
                        onClick={continueWithGoogle}
                        icon={
                          <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
                            <path fill="#FFC107" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
                            <path fill="#FF3D00" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
                            <path fill="#4CAF50" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" />
                            <path fill="#1976D2" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z" />
                          </svg>
                        }
                        className="!h-11 !rounded-xl !border-slate-200 !font-semibold !text-slate-700 hover:!border-teal-600 hover:!text-teal-800"
                      >
                        {t("Continue with Google")}
                      </Button>
                      <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
                        <span className="h-px flex-1 bg-slate-200" />
                        {t("or sign up with email or phone")}
                        <span className="h-px flex-1 bg-slate-200" />
                      </div>
                    </>
                  )}
                  <Form
                    form={signupForm}
                    layout="vertical"
                    onFinish={continueToVerificationChoice}
                    initialValues={signupDetails || { role: initialRole }}
                    requiredMark={false}
                  >
                  <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
                    <Item
                      name="fullname"
                      label={
                        <span className="text-sm font-medium text-slate-700">
                          {t("Full name")}
                        </span>
                      }
                      rules={[{ required: true }]}
                      className="!mb-4"
                    >
                      <Input
                        prefix={<UserOutlined className="text-slate-400" />}
                        placeholder={t("Your full name")}
                        size="large"
                        autoComplete="name"
                        className="!h-11 !rounded-xl !text-base sm:!text-sm"
                      />
                    </Item>

                    <Item
                      name="role"
                      label={
                        <span className="text-sm font-medium text-slate-700">
                          {t("I am here to")}
                        </span>
                      }
                      rules={[{ required: true }]}
                      className="!mb-4"
                    >
                      <Select
                        size="large"
                        className="!h-11 [&_.ant-select-selector]:!rounded-xl"
                        options={[
                          {
                            label: (
                              <span className="flex items-center gap-2">
                                <SearchOutlined className="text-teal-700" />
                                {t("Find a place to rent")}
                              </span>
                            ),
                            value: "tenant",
                          },
                          {
                            label: (
                              <span className="flex items-center gap-2">
                                <HomeOutlined className="text-teal-700" />
                                {t("List a place for rent")}
                              </span>
                            ),
                            value: "owner",
                          },
                        ]}
                      />
                    </Item>
                  </div>

                  <Item
                    name="mobile"
                    label={
                      <span className="text-sm font-medium text-slate-700">
                        {t("Phone number")}
                      </span>
                    }
                    rules={[
                      { required: true, message: t("Enter your phone number") },
                    ]}
                    className="!mb-4"
                  >
                    <Input
                      prefix={<PhoneOutlined className="text-slate-400" />}
                      placeholder="+91 98765 43210"
                      size="large"
                      inputMode="tel"
                      autoComplete="tel"
                      className="!h-11 !rounded-xl !text-base sm:!text-sm"
                    />
                  </Item>

                  <Item
                    name="email"
                    label={
                      <span className="text-sm font-medium text-slate-700">
                        {t("Email (optional)")}
                      </span>
                    }
                    rules={[
                      {
                        type: "email",
                        message: t("Enter a valid email address"),
                      },
                    ]}
                    className="!mb-4"
                  >
                    <Input
                      prefix={<MailOutlined className="text-slate-400" />}
                      placeholder="you@example.com"
                      size="large"
                      autoComplete="email"
                      className="!h-11 !rounded-xl !text-base sm:!text-sm"
                    />
                  </Item>

                  <Item
                    name="password"
                    label={
                      <span className="text-sm font-medium text-slate-700">
                        {t("Password for email sign-in (optional)")}
                      </span>
                    }
                    dependencies={["email"]}
                    rules={[
                      { min: 8, message: t("Use at least 8 characters") },
                      {
                        validator: async (_, value) => {
                          if (!value || signupForm.getFieldValue("email")) {
                            return;
                          }
                          throw new Error(
                            t(
                              "Enter an email address to enable email sign-in."
                            )
                          );
                        },
                      },
                    ]}
                    className="!mb-5"
                  >
                    <Input.Password
                      prefix={<LockOutlined className="text-slate-400" />}
                      placeholder={t("At least 8 characters")}
                      size="large"
                      autoComplete="new-password"
                      className="!h-11 !rounded-xl !text-base sm:!text-sm"
                    />
                  </Item>

                  <Item className="!mb-2">
                    <Button
                      type="primary"
                      htmlType="submit"
                      block
                      size="large"
                      icon={<ArrowRightOutlined />}
                      iconPosition="end"
                      className="!h-11 sm:!h-12 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !text-sm sm:!text-base !font-semibold !shadow-sm !shadow-teal-700/20"
                    >
                      {t("Continue")}
                    </Button>
                  </Item>
                  </Form>
                </>
              )}

              {/* STEP 2: Choose Verification Method */}
              {stage === "method" && (
                <div className="space-y-3.5">
                  <button
                    type="button"
                    disabled={sendingCode}
                    onClick={requestEmailCode}
                    className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-teal-600 hover:bg-teal-50/40 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:opacity-60"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition-colors group-hover:bg-teal-700 group-hover:text-white">
                        <MailOutlined className="text-base" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900">
                          {t("Verify with email OTP")}
                        </div>
                        <div className="truncate text-xs text-slate-500">
                          {signupDetails?.email ||
                            t("Requires email & password")}
                        </div>
                      </div>
                    </div>
                    <ArrowRightOutlined className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700" />
                  </button>

                  <button
                    type="button"
                    disabled={sendingCode}
                    onClick={choosePhoneVerification}
                    className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-teal-600 hover:bg-teal-50/40 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:opacity-60"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition-colors group-hover:bg-teal-700 group-hover:text-white">
                        <PhoneOutlined className="text-base" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900">
                          {t("Verify with phone OTP")}
                        </div>
                        <div className="truncate text-xs text-slate-500">
                          {signupDetails?.mobile}
                        </div>
                      </div>
                    </div>
                    <ArrowRightOutlined className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700" />
                  </button>

                  <div className="pt-2">
                    <Button
                      type="text"
                      block
                      icon={<ArrowLeftOutlined />}
                      disabled={sendingCode}
                      onClick={() => {
                        setErrorMessage("");
                        setStage("details");
                      }}
                      className="!h-10 !rounded-xl !text-xs sm:!text-sm !font-medium !text-slate-600 hover:!bg-slate-100 hover:!text-slate-900"
                    >
                      {t("Back to account details")}
                    </Button>
                  </div>
                </div>
              )}

              {/* STEP 3: OTP Verification */}
              {stage === "otp" && (
                <Form
                  layout="vertical"
                  onFinish={verifyCode}
                  requiredMark={false}
                >
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/80 bg-teal-50/70 px-3 py-2.5 text-xs sm:px-3.5 sm:text-sm">
                    <span className="break-all text-slate-600">
                      {t("Code sent to")}{" "}
                      <strong className="font-semibold text-slate-900">
                        {verificationMethod === "phone"
                          ? phone
                          : signupDetails.email}
                      </strong>
                    </span>
                    <Button
                      type="link"
                      size="small"
                      icon={<EditOutlined />}
                      className="!h-auto !p-0 !text-xs sm:!text-sm !font-semibold !text-teal-700 hover:!text-teal-800"
                      onClick={backToVerificationChoice}
                    >
                      {t("Change method")}
                    </Button>
                  </div>

                  <Item
                    name="code"
                    label={
                      <span className="text-sm font-medium text-slate-700">
                        {t("Verification code")}
                      </span>
                    }
                    rules={[
                      { required: true, message: t("Enter the 6-digit code") },
                      {
                        pattern: /^\d{6}$/,
                        message: t("Enter the 6-digit code"),
                      },
                    ]}
                    className="!mb-3"
                  >
                    <Input
                      prefix={
                        <SafetyCertificateOutlined className="text-slate-400" />
                      }
                      placeholder="••••••"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      size="large"
                      className="!h-11 !rounded-xl !font-mono !text-base sm:!text-lg !tracking-[0.25em] sm:!tracking-[0.35em]"
                    />
                  </Item>

                  {verificationMethod === "email" && (
                    <div className="mb-4">
                      <Button
                        type="link"
                        className="!h-auto !px-0 !text-xs sm:!text-sm !font-semibold !text-teal-700 hover:!text-teal-800 disabled:!text-slate-400"
                        disabled={emailResendAfter > 0 || sendingCode}
                        loading={sendingCode}
                        onClick={requestEmailCode}
                      >
                        {emailResendAfter > 0
                          ? `${t("Resend email code")} (${emailResendAfter}s)`
                          : t("Resend email code")}
                      </Button>
                    </div>
                  )}

                  <Item className="!mb-2 !mt-4">
                    <Button
                      type="primary"
                      htmlType="submit"
                      block
                      size="large"
                      loading={loading}
                      className="!h-11 sm:!h-12 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !text-sm sm:!text-base !font-semibold !shadow-sm !shadow-teal-700/20"
                    >
                      {t("Verify and create account")}
                    </Button>
                  </Item>
                </Form>
              )}

              <div ref={recaptchaRef} />

              {/* Footer Sign-in Link */}
              <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500 sm:mt-7 sm:pt-5 sm:text-sm">
                {t("Already registered?")}{" "}
                <Link
                  className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                  to="/login"
                  state={location.state}
                >
                  {t("Sign in")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </Homelayout>
  );
};

export default Signup;