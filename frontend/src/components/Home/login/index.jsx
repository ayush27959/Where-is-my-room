import {
  ArrowRightOutlined,
  CheckCircleFilled,
  EditOutlined,
  LockOutlined,
  MailOutlined,
  MobileOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { Alert, Button, Form, Input, Segmented } from "antd";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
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

const Login = () => {
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [phone, setPhone] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [loginMethod, setLoginMethod] = useState("email");
  const verifierRef = useRef(null);
  const recaptchaRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useLanguage();

  useEffect(() => () => clearPhoneVerifier(verifierRef), []);

  const sendCode = async ({ mobile }) => {
    const phoneNumber = normalizePhoneNumber(mobile);
    if (!isValidPhoneNumber(mobile)) {
      toast.error(
        t(
          "Enter a valid phone number with country code. Indian 10-digit numbers are also accepted."
        )
      );
      return;
    }

    try {
      setSendingCode(true);
      setErrorMessage("");
      const result = await requestPhoneOtp(
        phoneNumber,
        recaptchaRef.current,
        verifierRef
      );
      setPhone(phoneNumber);
      setConfirmation(result);
      toast.success(t("A verification code has been sent to your phone."));
    } catch (error) {
      toast.error(error.message || t("Unable to send the verification code."));
    } finally {
      setSendingCode(false);
    }
  };

  const verifyCode = async ({ code }) => {
    try {
      setLoading(true);
      setErrorMessage("");
      const credential = await confirmation.confirm(code.trim());
      const idToken = await credential.user.getIdToken();
      const { data } = await http.post("/api/user/phone/login", { idToken });
      if (data.user) {
        sessionStorage.setItem("userInfo", JSON.stringify(data.user));
      }
      await clearFirebasePhoneSession();
      return navigate(getAuthRedirectPath(location.state?.from, data.role));
    } catch (error) {
      await clearFirebasePhoneSession();
      setErrorMessage(
        error.response?.data?.message ||
          error.message ||
          t("Unable to sign in.")
      );
      clearPhoneVerifier(verifierRef);
    } finally {
      setLoading(false);
    }
  };

  const emailLogin = async (values) => {
    try {
      setLoading(true);
      setErrorMessage("");
      const { data } = await http.post("/api/user/email/login", values);
      if (data.user) {
        sessionStorage.setItem("userInfo", JSON.stringify(data.user));
      }
      return navigate(getAuthRedirectPath(location.state?.from, data.role));
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message ||
          error.message ||
          t("Unable to sign in.")
      );
    } finally {
      setLoading(false);
    }
  };

  const googleLogin = async () => {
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

  const handleMethodChange = (value) => {
    setLoginMethod(value);
    setErrorMessage("");
    setConfirmation(null);
  };

  return (
    <section className="mx-auto flex w-full max-w-5xl items-center justify-center px-1 py-2 sm:px-0 sm:py-6 lg:py-10">
      <div className="grid w-full grid-cols-1 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-lg shadow-slate-900/5 sm:rounded-3xl sm:shadow-xl lg:grid-cols-12">
        {/* Top Banner on Mobile / Left Brand Panel on Desktop */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-teal-800 via-teal-900 to-slate-900 p-5 text-white sm:p-8 lg:col-span-5 lg:p-10">
          {/* Decorative Ambient Glow */}
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-teal-400/15 blur-3xl sm:h-56 sm:w-56" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-48 w-48 rounded-full bg-emerald-400/10 blur-3xl sm:h-56 sm:w-56" />

          <div className="relative z-10">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/25 bg-teal-400/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-widest text-teal-200 sm:px-3.5 sm:py-1 sm:text-xs">
              {t("Welcome back")}
            </span>

            <h1 className="mt-3 text-xl font-bold leading-snug tracking-tight text-white sm:mt-5 sm:text-2xl lg:mt-6 lg:text-3xl">
              {t("Find your place. Make it home.")}
            </h1>

            <p className="mt-2 text-xs leading-relaxed text-teal-100/85 sm:mt-3.5 sm:text-sm">
              {t(
                "Sign in to revisit your shortlist, talk with property owners, or manage the places you have listed."
              )}
            </p>
          </div>

          {/* Trust Highlights (hidden on compact mobile to keep form above the fold) */}
          <div className="relative z-10 mt-6 hidden space-y-2.5 border-t border-white/10 pt-5 text-xs text-teal-100/90 sm:block lg:mt-8 lg:space-y-3 lg:pt-6 lg:text-sm">
            <div className="flex items-center gap-2.5">
              <CheckCircleFilled className="shrink-0 text-teal-400" />
              <span>{t("Saved shortlists synced across devices")}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircleFilled className="shrink-0 text-teal-400" />
              <span>{t("Direct chat with verified property owners")}</span>
            </div>
          </div>
        </div>

        {/* Form Panel */}
        <div className="flex flex-col justify-center p-5 sm:p-8 md:p-10 lg:col-span-7 lg:px-12">
          <div className="mx-auto w-full max-w-md">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {t("Sign in")}
            </h2>
            <p className="mt-1 text-xs text-slate-500 sm:mt-1.5 sm:text-sm">
              {t("Continue with Google, phone OTP, or email and password.")}
            </p>

            {/* Responsive Full-Width Segmented Toggle */}
            <div className="mt-5 mb-5 sm:mt-6 sm:mb-6">
              <Segmented
                block
                size="large"
                value={loginMethod}
                onChange={handleMethodChange}
                className="!rounded-xl !bg-slate-100 !p-1"
                options={[
                  {
                    label: (
                      <span className="flex items-center justify-center gap-1.5 text-xs font-medium sm:gap-2 sm:text-sm">
                        <MailOutlined />
                        <span className="sm:hidden">{t("Email")}</span>
                        <span className="hidden sm:inline">
                          {t("Email and password")}
                        </span>
                      </span>
                    ),
                    value: "email",
                  },
                  {
                    label: (
                      <span className="flex items-center justify-center gap-1.5 text-xs font-medium sm:gap-2 sm:text-sm">
                        <MobileOutlined />
                        <span>{t("Phone OTP")}</span>
                      </span>
                    ),
                    value: "phone",
                  },
                ]}
              />
            </div>

            <Button
              block
              size="large"
              loading={loading}
              onClick={googleLogin}
              icon={<span className="font-bold text-blue-600">G</span>}
              className="!h-11 !rounded-xl !border-slate-200 !font-semibold !text-slate-700 hover:!border-teal-600 hover:!text-teal-800"
            >
              {t("Continue with Google")}
            </Button>
            <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              {t("or sign in with phone or email")}
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            {errorMessage && (
              <Alert
                className="!mb-5 !rounded-xl !text-xs sm:!text-sm"
                type="error"
                showIcon
                message={errorMessage}
              />
            )}

            {/* Email & Password Form */}
            {loginMethod === "email" ? (
              <Form
                name="Email-login-form"
                layout="vertical"
                onFinish={emailLogin}
                requiredMark={false}
              >
                <Item
                  name="email"
                  label={
                    <span className="text-sm font-medium text-slate-700">
                      {t("Email")}
                    </span>
                  }
                  rules={[{ required: true, type: "email" }]}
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
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-700">
                        {t("Password")}
                      </span>
                      <Link
                        to="/forgot-password"
                        className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                      >
                        {t("Forgot password?")}
                      </Link>
                    </div>
                  }
                  rules={[{ required: true }]}
                >
                  <Input.Password
                    prefix={<LockOutlined className="text-slate-400" />}
                    placeholder={t("Enter your password")}
                    size="large"
                    autoComplete="current-password"
                    className="!h-11 !rounded-xl !text-base sm:!text-sm"
                  />
                </Item>

                <Item className="!mb-2 !mt-5 sm:!mt-6">
                  <Button
                    type="primary"
                    htmlType="submit"
                    block
                    size="large"
                    loading={loading}
                    icon={<ArrowRightOutlined />}
                    iconPosition="end"
                    className="!h-11 sm:!h-12 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !text-sm sm:!text-base !font-semibold !shadow-sm !shadow-teal-700/20"
                  >
                    {t("Sign in")}
                  </Button>
                </Item>
              </Form>
            ) : !confirmation ? (
              /* Phone Number Entry Form */
              <Form
                name="Phone-login-form"
                layout="vertical"
                onFinish={sendCode}
                requiredMark={false}
              >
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
                  extra={
                    <span className="mt-1 block text-xs leading-relaxed text-slate-400">
                      {t(
                        "We will send a 6-digit one-time verification code via SMS."
                      )}
                    </span>
                  }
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

                <Item className="!mb-2 !mt-5 sm:!mt-6">
                  <Button
                    type="primary"
                    htmlType="submit"
                    block
                    size="large"
                    loading={sendingCode}
                    icon={<ArrowRightOutlined />}
                    iconPosition="end"
                    className="!h-11 sm:!h-12 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !text-sm sm:!text-base !font-semibold !shadow-sm !shadow-teal-700/20"
                  >
                    {t("Send verification code")}
                  </Button>
                </Item>
              </Form>
            ) : (
              /* 6-Digit OTP Verification Form */
              <Form
                name="Phone-otp-form"
                layout="vertical"
                onFinish={verifyCode}
                requiredMark={false}
              >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/80 bg-teal-50/70 px-3 py-2.5 text-xs sm:px-3.5 sm:text-sm">
                  <span className="break-all text-slate-600">
                    {t("Code sent to")}{" "}
                    <strong className="font-semibold text-slate-900">
                      {phone}
                    </strong>
                  </span>
                  <Button
                    type="link"
                    size="small"
                    icon={<EditOutlined />}
                    className="!h-auto !p-0 !text-xs sm:!text-sm !font-semibold !text-teal-700 hover:!text-teal-800"
                    onClick={() => {
                      setConfirmation(null);
                      setErrorMessage("");
                    }}
                  >
                    {t("Change")}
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

                <Item className="!mb-2 !mt-5 sm:!mt-6">
                  <Button
                    type="primary"
                    htmlType="submit"
                    block
                    size="large"
                    loading={loading}
                    className="!h-11 sm:!h-12 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !text-sm sm:!text-base !font-semibold !shadow-sm !shadow-teal-700/20"
                  >
                    {t("Verify and sign in")}
                  </Button>
                </Item>
              </Form>
            )}

            <div ref={recaptchaRef} />

            {/* Footer Signup Prompt */}
            <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500 sm:mt-7 sm:pt-5 sm:text-sm">
              {t("New to Where Is My Room?")}{" "}
              <Link
                to="/signup"
                state={location.state}
                className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
              >
                {t("Create an account")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Login;