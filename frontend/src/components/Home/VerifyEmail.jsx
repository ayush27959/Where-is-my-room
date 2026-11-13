import { useState } from "react";
import { Alert, Button, Card, Form, Input, message } from "antd";
import { Link, useSearchParams } from "react-router-dom";
import Homelayout from "../../layout/Homelayout";
import http from "../../utils/http";
import { useLanguage } from "../../context/LanguageContextCore";

const VerifyEmail = () => {
  const { t } = useLanguage();
  const [params] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [resending, setResending] = useState(false);
  const token = params.get("token") || "";

  const verify = async () => {
    try {
      setLoading(true);
      const { data } = await http.post("/api/user/verification/confirm", { token });
      setStatus(data.message);
    } catch (error) {
      setStatus(error.response?.data?.message || "Unable to verify this email address.");
    } finally {
      setLoading(false);
    }
  };

  const resend = async (values) => {
    try {
      setResending(true);
      const { data } = await http.post("/api/user/verification/resend", values);
      message.success(data.message);
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to resend the verification email");
    } finally {
      setResending(false);
    }
  };

  const verified = status.includes("verified");
  const canVerify = /^[a-f0-9]{64}$/i.test(token);

  return (
    <Homelayout>
      <section className="auth-shell">
        <div className="auth-intro">
          <span className="mb-5 text-sm font-bold uppercase tracking-[0.15em] text-teal-200">{t("Email security")}</span>
          <h1>{t("Verify your email address.")}</h1>
          <p>{t("Confirm that you can receive messages at the email address used for your Where Is My Room account.")}</p>
        </div>
        <div className="auth-form">
          <Card>
            <h2 className="mb-3 text-2xl font-bold tracking-tight text-slate-900">{t("Email verification")}</h2>
            {status && (
              <Alert
                className="mb-5"
                type={verified ? "success" : "warning"}
                showIcon
                message={status}
              />
            )}
            {!status && canVerify && (
              <>
                <p className="mb-5 text-sm text-slate-600">
                  {t("Press the button to verify your email. Verification links expire after 24 hours.")}
                </p>
                <Button type="primary" block loading={loading} onClick={verify}>{t("Verify email address")}</Button>
              </>
            )}
            {(!canVerify || (status && !verified)) && (
              <Form layout="vertical" onFinish={resend}>
                <p className="text-sm text-slate-600">{t("Link expired or invalid? Enter your signup email and we’ll send a new link.")}</p>
                <Form.Item
                  name="email"
                  label={t("Email address")}
                  rules={[{ required: true }, { type: "email", message: t("Enter a valid email address") }]}
                >
                  <Input placeholder="you@example.com" />
                </Form.Item>
                <Button htmlType="submit" block loading={resending}>{t("Resend verification email")}</Button>
              </Form>
            )}
            <p className="mt-5 mb-0 text-sm text-slate-500">
              <Link className="font-semibold" to="/login">{t("Go to sign in")}</Link>
            </p>
          </Card>
        </div>
      </section>
    </Homelayout>
  );
};

export default VerifyEmail;
