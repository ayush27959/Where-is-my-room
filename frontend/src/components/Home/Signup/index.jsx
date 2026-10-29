import { LockOutlined, UserOutlined, PhoneOutlined } from "@ant-design/icons";
import { Alert, Button, Card, Form, Input, Select, message } from "antd";
import { Link, useSearchParams } from "react-router-dom";
import { useState } from "react";
import Homelayout from "../../../layout/Homelayout";
import http from "../../../utils/http";
import { useLanguage } from "../../../context/LanguageContextCore";

const { Item } = Form;

const Signup = () => {
  const [signupForm] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [verificationEmailError, setVerificationEmailError] = useState("");
  const [resending, setResending] = useState(false);
  const [params] = useSearchParams();
  const initialRole = params.get("role") === "owner" ? "owner" : "tenant";
  const { t } = useLanguage();

  const onFinish = async (values) => {
    try {
      setLoading(true);
      const { data } = await http.post("/api/user/signup", values);
      setRegisteredEmail(data.email || values.email);
      setVerificationEmailError("");
      message.success("Check your email for a verification link.");
    } catch (error) {
      if (error.response?.data?.code === "VERIFICATION_EMAIL_FAILED") {
        setRegisteredEmail(error.response.data.email || values.email);
        setVerificationEmailError(error.response.data.message);
      }
      message.error(error.response?.data?.message || "Unable to create your account");
    } finally {
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    try {
      setResending(true);
      const { data } = await http.post("/api/user/verification/resend", { email: registeredEmail });
      setVerificationEmailError("");
      message.success(data.message);
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to resend the verification email");
    } finally {
      setResending(false);
    }
  };

  return (
    <Homelayout>
      <section className="auth-shell">
        <div className="auth-intro">
          <span className="mb-5 text-sm font-bold uppercase tracking-[0.15em] text-teal-200">{t("Join Where Is My Room")}</span>
          <h1>{t("Start your next chapter here.")}</h1>
          <p>{t("Create a renter account to save places and contact owners, or choose owner to publish a room, PG, or flat.")}</p>
        </div>
        <div className="auth-form">
          <Card>
            {registeredEmail ? (
              <>
                <h2 className="mb-2 text-2xl font-bold tracking-tight text-slate-900">{t("Verify your email")}</h2>
                <Alert
                  className="mb-5"
                  type={verificationEmailError ? "error" : "info"}
                  showIcon
                  message={verificationEmailError || t("One more step to activate your account")}
                  description={!verificationEmailError
                    ? `${t("We sent a verification link to")} ${registeredEmail}. ${t("Open it to verify your address, then sign in. The link expires in 24 hours.")}`
                    : `${t("Your account is saved, but the email could not be delivered. Check your email settings, then try sending the link again to")} ${registeredEmail}.`}
                />
                <Button block loading={resending} onClick={resendVerification}>{t("Resend verification email")}</Button>
                <p className="mt-5 mb-0 text-sm text-slate-500">
                  {t("Already verified?")} <Link className="font-semibold" to="/login">{t("Sign in")}</Link>
                </p>
              </>
            ) : (
              <>
                <h2 className="mb-1 text-2xl font-bold tracking-tight text-slate-900">{t("Create account")}</h2>
                <p className="mb-7 text-sm text-slate-500">{t("Tell us a little about yourself. We’ll email you a link to verify your address.")}</p>
                <Form form={signupForm} layout="vertical" onFinish={onFinish} initialValues={{ role: initialRole }}>
              <Item name="fullname" label={t("Full name")} rules={[{ required: true }]}>
                <Input prefix={<UserOutlined />} placeholder={t("Your full name")} size="large" />
              </Item>
              <Item name="mobile" label={t("Mobile")} rules={[{ required: true }]}>
                <Input prefix={<PhoneOutlined />} placeholder={t("Your mobile number")} size="large" />
              </Item>
              <Item name="email" label={t("Email")} rules={[{ required: true, type: "email" }]}>
                <Input prefix={<UserOutlined />} placeholder="you@example.com" size="large" />
              </Item>
              <Item name="role" label={t("I am here to")} rules={[{ required: true }]}>
                <Select
                  size="large"
                  options={[
                    { label: t("Find a place to rent"), value: "tenant" },
                    { label: t("List a place for rent"), value: "owner" },
                  ]}
                />
              </Item>
              <Item name="password" label={t("Password")} rules={[{ required: true, min: 8, message: t("Use at least 8 characters") }]}>
                <Input.Password prefix={<LockOutlined />} placeholder={t("At least 8 characters")} size="large" />
              </Item>
              <Item className="!mb-4">
                <Button type="primary" htmlType="submit" block size="large" loading={loading} className="!rounded-xl !font-semibold">
                  {t("Create account")}
                </Button>
              </Item>
                </Form>
                <p className="mb-0 text-sm text-slate-500">{t("Already registered?")} <Link className="font-semibold" to="/login">{t("Sign in")}</Link></p>
              </>
            )}
          </Card>
        </div>
      </section>
    </Homelayout>
  );
};

export default Signup;
