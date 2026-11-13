import { LockOutlined, UserOutlined } from "@ant-design/icons";
import { Form, Input, Card, Button, Alert, message } from "antd";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { toast } from "react-toastify";
import http from "../../../utils/http";
import { useLanguage } from "../../../context/LanguageContextCore";

const { Item } = Form;

const Login = () => {
  const [loginForm] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [resending, setResending] = useState(false);
  const navigate = useNavigate();
  const { t } = useLanguage();

  const onFinish = async (values) => {
    setVerificationEmail("");
    try {
      setLoading(true);
      const { data } = await http.post("/api/user/login", values);
      if (data.user) sessionStorage.setItem("userInfo", JSON.stringify(data.user));
      if (data.role === "admin") return navigate("/admin");
      return navigate("/app");
    } catch (err) {
      if (err.response?.data?.code === "EMAIL_NOT_VERIFIED") {
        setVerificationEmail(values.email);
      }
      toast.error(err.response ? err.response.data.message : err.message);
    } finally {
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    try {
      setResending(true);
      const { data } = await http.post("/api/user/verification/resend", { email: verificationEmail });
      message.success(data.message);
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to resend the verification email");
    } finally {
      setResending(false);
    }
  };

  return (
    <section className="auth-shell auth-login">
      <div className="auth-intro">
        <span className="mb-5 text-sm font-bold uppercase tracking-[0.15em] text-teal-200">
          {t("Welcome back")}
        </span>
        <h1>{t("Find your place. Make it home.")}</h1>
        <p>{t("Sign in to revisit your shortlist, talk with property owners, or manage the places you have listed.")}</p>
      </div>
      <div className="auth-form">
        <Card>
          <h2 className="mb-1 text-2xl font-bold tracking-tight text-slate-900">{t("Sign in")}</h2>
          <p className="mb-7 text-sm text-slate-500">{t("Enter your account details to continue.")}</p>
          {verificationEmail && (
            <Alert
              className="mb-5"
              type="warning"
              showIcon
              message={t("Email verification required")}
              description={(
                <div>
                  <p>{t("Verify your email before signing in. Check your inbox and spam folder.")} ({verificationEmail})</p>
                  <Button size="small" loading={resending} onClick={resendVerification}>
                    {t("Resend verification email")}
                  </Button>
                </div>
              )}
            />
          )}
          <Form name="Login-form" layout="vertical" onFinish={onFinish} form={loginForm}>
            <Item name="email" label={t("Email")} rules={[{ required: true, type: "email" }]}>
              <Input prefix={<UserOutlined />} placeholder="you@example.com" size="large" />
            </Item>
            <Item name="password" label={t("Password")} rules={[{ required: true }]}>
              <Input.Password prefix={<LockOutlined />} placeholder={t("Enter your password")} size="large" />
            </Item>
            <Item className="!mb-4">
              <Button type="primary" htmlType="submit" block size="large" loading={loading} className="!rounded-xl !font-semibold">
                {t("Sign in")}
              </Button>
            </Item>
          </Form>
          <div className="auth-login-links flex flex-wrap justify-between gap-3 text-sm font-semibold">
            <Link to="/forgot-password">{t("Forgot password?")}</Link>
            <Link to="/signup">{t("Create an account")}</Link>
          </div>
        </Card>
      </div>
    </section>
  );
};

export default Login;
