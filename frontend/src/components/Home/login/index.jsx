import { LockOutlined, UserOutlined } from "@ant-design/icons";
import { Form, Input, Card, Button, Alert, message } from "antd";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { toast } from "react-toastify";
import http from "../../../utils/http";

const { Item } = Form;

const Login = () => {
  const [loginForm] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [resending, setResending] = useState(false);
  const navigate = useNavigate();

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
    <section className="auth-shell">
      <div className="auth-intro">
        <span className="mb-5 text-sm font-bold uppercase tracking-[0.15em] text-teal-200">
          Welcome back
        </span>
        <h1>Find your place. Make it home.</h1>
        <p>Sign in to revisit your shortlist, talk with property owners, or manage the places you have listed.</p>
      </div>
      <div className="auth-form">
        <Card>
          <h2 className="mb-1 text-2xl font-bold tracking-tight text-slate-900">Sign in</h2>
          <p className="mb-7 text-sm text-slate-500">Enter your account details to continue.</p>
          {verificationEmail && (
            <Alert
              className="mb-5"
              type="warning"
              showIcon
              message="Email verification required"
              description={(
                <div>
                  <p>Verify {verificationEmail} before signing in. Check your inbox and spam folder.</p>
                  <Button size="small" loading={resending} onClick={resendVerification}>
                    Resend verification email
                  </Button>
                </div>
              )}
            />
          )}
          <Form name="Login-form" layout="vertical" onFinish={onFinish} form={loginForm}>
            <Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
              <Input prefix={<UserOutlined />} placeholder="you@example.com" size="large" />
            </Item>
            <Item name="password" label="Password" rules={[{ required: true }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="Enter your password" size="large" />
            </Item>
            <Item className="!mb-4">
              <Button type="primary" htmlType="submit" block size="large" loading={loading} className="!rounded-xl !font-semibold">
                Sign in
              </Button>
            </Item>
          </Form>
          <div className="flex flex-wrap justify-between gap-3 text-sm font-semibold">
            <Link to="/forgot-password">Forgot password?</Link>
            <Link to="/signup">Create an account</Link>
          </div>
        </Card>
      </div>
    </section>
  );
};

export default Login;
