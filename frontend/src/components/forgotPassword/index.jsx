import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleFilled,
  KeyOutlined,
  LockOutlined,
  MailOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { Alert, Button, Form, Input, Skeleton, message } from "antd";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import Homelayout from "../../layout/Homelayout";
import http from "../../utils/http";
import { useLanguage } from "../../context/LanguageContextCore";

const { Item } = Form;

const ForgotPassword = () => {
  const { t } = useLanguage();
  const [params] = useSearchParams();
  const [token, setToken] = useState("");
  const [verifyingToken, setVerifyingToken] = useState(Boolean(params.get("token")));
  const [resetSentTo, setResetSentTo] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const candidateToken = params.get("token") || "";

  useEffect(() => {
    let active = true;
    if (!candidateToken) {
      setToken("");
      setVerifyingToken(false);
      return () => {
        active = false;
      };
    }

    setVerifyingToken(true);
    http
      .post(
        "/api/user/verify-token",
        {},
        {
          headers: { Authorization: `Bearer ${candidateToken}` },
        }
      )
      .then(() => {
        if (active) {
          setToken(candidateToken);
          setErrorMessage("");
        }
      })
      .catch((error) => {
        if (active) {
          setToken("");
          setErrorMessage(
            error.response?.data?.message ||
              t("This reset link is invalid or expired.")
          );
        }
      })
      .finally(() => {
        if (active) setVerifyingToken(false);
      });

    return () => {
      active = false;
    };
  }, [candidateToken, t]);

  const requestReset = async ({ email }) => {
    try {
      setLoading(true);
      setErrorMessage("");
      const { data } = await http.post("/api/user/forgot-password", { email });
      setResetSentTo(email);
      message.success(data.message);
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        t("Unable to send password reset instructions.");
      setErrorMessage(msg);
      message.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (values) => {
    try {
      setLoading(true);
      setErrorMessage("");
      await http.put(
        "/api/user/change-password",
        { password: values.password },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      message.success(
        t("Password changed successfully. Sign in with your new password.")
      );
      navigate("/login");
    } catch (error) {
      const msg =
        error.response?.data?.message || t("Unable to change password.");
      setErrorMessage(msg);
      message.error(msg);
    } finally {
      setLoading(false);
    }
  };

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
                {t("Email account recovery")}
              </span>

              <h1 className="mt-3 text-xl font-bold leading-snug tracking-tight text-white sm:mt-5 sm:text-2xl lg:mt-6 lg:text-3xl">
                {token ? t("Choose a new password.") : t("Reset your password.")}
              </h1>

              <p className="mt-2 text-xs leading-relaxed text-teal-100/85 sm:mt-3.5 sm:text-sm">
                {t(
                  "Phone OTP sign-in remains available even if you do not use email sign-in."
                )}
              </p>
            </div>

            {/* Security Highlights (hidden on compact mobile to keep form above the fold) */}
            <div className="relative z-10 mt-6 hidden space-y-2.5 border-t border-white/10 pt-5 text-xs text-teal-100/90 sm:block lg:mt-8 lg:space-y-3 lg:pt-6 lg:text-sm">
              <div className="flex items-center gap-2.5">
                <CheckCircleFilled className="shrink-0 text-teal-400" />
                <span>{t("Reset links expire automatically for safety")}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircleFilled className="shrink-0 text-teal-400" />
                <span>{t("Instant access via Phone OTP anytime")}</span>
              </div>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="flex flex-col justify-center p-5 sm:p-8 md:p-10 lg:col-span-7 lg:px-12">
            <div className="mx-auto w-full max-w-md">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                {token ? (
                  <SafetyCertificateOutlined className="text-lg" />
                ) : (
                  <KeyOutlined className="text-lg" />
                )}
              </div>

              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {token ? t("Change password") : t("Forgot password?")}
              </h2>

              {verifyingToken ? (
                <div className="mt-6 space-y-4">
                  <Skeleton active paragraph={{ rows: 3 }} />
                </div>
              ) : (
                <>
                  {errorMessage && (
                    <Alert
                      className="!mt-4 !mb-5 !rounded-xl !text-xs sm:!text-sm"
                      type="warning"
                      showIcon
                      message={errorMessage}
                    />
                  )}

                  {resetSentTo && !token && !errorMessage && (
                    <Alert
                      className="!mt-4 !mb-5 !rounded-xl !text-xs sm:!text-sm"
                      type="success"
                      showIcon
                      message={
                        <span>
                          {t("Reset instructions sent to")}{" "}
                          <strong className="font-semibold">{resetSentTo}</strong>
                          .{" "}
                          {t(
                            "Check your inbox or spam folder (expires in 15 minutes)."
                          )}
                        </span>
                      }
                    />
                  )}

                  {token ? (
                    <Form
                      layout="vertical"
                      onFinish={changePassword}
                      requiredMark={false}
                      className="mt-5"
                    >
                      <Item
                        name="password"
                        label={
                          <span className="text-sm font-medium text-slate-700">
                            {t("New password")}
                          </span>
                        }
                        rules={[
                          { required: true },
                          {
                            min: 8,
                            message: t("Use at least 8 characters"),
                          },
                        ]}
                        className="!mb-4"
                      >
                        <Input.Password
                          prefix={<LockOutlined className="text-slate-400" />}
                          placeholder={t("At least 8 characters")}
                          size="large"
                          autoComplete="new-password"
                          className="!h-11 !rounded-xl !text-base sm:!text-sm"
                        />
                      </Item>

                      <Item
                        name="confirmPassword"
                        label={
                          <span className="text-sm font-medium text-slate-700">
                            {t("Confirm password")}
                          </span>
                        }
                        dependencies={["password"]}
                        rules={[
                          { required: true },
                          ({ getFieldValue }) => ({
                            validator(_, value) {
                              if (
                                !value ||
                                getFieldValue("password") === value
                              ) {
                                return Promise.resolve();
                              }
                              return Promise.reject(
                                new Error(t("The passwords do not match."))
                              );
                            },
                          }),
                        ]}
                        className="!mb-5"
                      >
                        <Input.Password
                          prefix={<LockOutlined className="text-slate-400" />}
                          placeholder={t("Re-enter your new password")}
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
                          loading={loading}
                          className="!h-11 sm:!h-12 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !text-sm sm:!text-base !font-semibold !shadow-sm !shadow-teal-700/20"
                        >
                          {t("Change password")}
                        </Button>
                      </Item>
                    </Form>
                  ) : (
                    <Form
                      layout="vertical"
                      onFinish={requestReset}
                      requiredMark={false}
                      className="mt-3"
                    >
                      <p className="mb-5 text-xs leading-relaxed text-slate-500 sm:text-sm">
                        {t(
                          "Enter the email used for email sign-in. The reset link expires after 15 minutes."
                        )}
                      </p>

                      <Item
                        name="email"
                        label={
                          <span className="text-sm font-medium text-slate-700">
                            {t("Email")}
                          </span>
                        }
                        rules={[{ required: true, type: "email" }]}
                        className="!mb-5"
                      >
                        <Input
                          prefix={<MailOutlined className="text-slate-400" />}
                          placeholder="you@example.com"
                          size="large"
                          autoComplete="email"
                          className="!h-11 !rounded-xl !text-base sm:!text-sm"
                        />
                      </Item>

                      <Item className="!mb-2">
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
                          {t("Send reset link")}
                        </Button>
                      </Item>
                    </Form>
                  )}
                </>
              )}

              {/* Back to Sign In */}
              <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500 sm:mt-7 sm:pt-5 sm:text-sm">
                <Link
                  className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                  to="/login"
                >
                  <ArrowLeftOutlined className="text-xs" />
                  <span>{t("Go to sign in")}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </Homelayout>
  );
};

export default ForgotPassword;