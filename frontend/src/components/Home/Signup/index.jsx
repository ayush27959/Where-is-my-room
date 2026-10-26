import { LockOutlined, UserOutlined, PhoneOutlined } from "@ant-design/icons";
import { Alert, Button, Card, Form, Input, Select, message } from "antd";
import { Link, useSearchParams } from "react-router-dom";
import { useState } from "react";
import Homelayout from "../../../layout/Homelayout";
import http from "../../../utils/http";

const { Item } = Form;

const Signup = () => {
  const [signupForm] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [verificationEmailError, setVerificationEmailError] = useState("");
  const [resending, setResending] = useState(false);
  const [params] = useSearchParams();
  const initialRole = params.get("role") === "owner" ? "owner" : "tenant";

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
          <span className="mb-5 text-sm font-bold uppercase tracking-[0.15em] text-teal-200">Join Where Is My Room</span>
          <h1>Start your next chapter here.</h1>
          <p>Create a renter account to save places and contact owners, or choose owner to publish a room, PG, or flat.</p>
        </div>
        <div className="auth-form">
          <Card>
            {registeredEmail ? (
              <>
                <h2 className="mb-2 text-2xl font-bold tracking-tight text-slate-900">Verify your email</h2>
                <Alert
                  className="mb-5"
                  type={verificationEmailError ? "error" : "info"}
                  showIcon
                  message={verificationEmailError || "One more step to activate your account"}
                  description={!verificationEmailError
                    ? `We sent a verification link to ${registeredEmail}. Open it to verify your address, then sign in. The link expires in 24 hours.`
                    : `Your account is saved, but the email could not be delivered. Check your email settings, then try sending the link again to ${registeredEmail}.`}
                />
                <Button block loading={resending} onClick={resendVerification}>Resend verification email</Button>
                <p className="mt-5 mb-0 text-sm text-slate-500">
                  Already verified? <Link className="font-semibold" to="/login">Sign in</Link>
                </p>
              </>
            ) : (
              <>
                <h2 className="mb-1 text-2xl font-bold tracking-tight text-slate-900">Create account</h2>
                <p className="mb-7 text-sm text-slate-500">Tell us a little about yourself. We’ll email you a link to verify your address.</p>
                <Form form={signupForm} layout="vertical" onFinish={onFinish} initialValues={{ role: initialRole }}>
              <Item name="fullname" label="Full name" rules={[{ required: true }]}>
                <Input prefix={<UserOutlined />} placeholder="Your full name" size="large" />
              </Item>
              <Item name="mobile" label="Mobile" rules={[{ required: true }]}>
                <Input prefix={<PhoneOutlined />} placeholder="Your mobile number" size="large" />
              </Item>
              <Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
                <Input prefix={<UserOutlined />} placeholder="you@example.com" size="large" />
              </Item>
              <Item name="role" label="I am here to" rules={[{ required: true }]}>
                <Select
                  size="large"
                  options={[
                    { label: "Find a place to rent", value: "tenant" },
                    { label: "List a place for rent", value: "owner" },
                  ]}
                />
              </Item>
              <Item name="password" label="Password" rules={[{ required: true, min: 8, message: "Use at least 8 characters" }]}>
                <Input.Password prefix={<LockOutlined />} placeholder="At least 8 characters" size="large" />
              </Item>
              <Item className="!mb-4">
                <Button type="primary" htmlType="submit" block size="large" loading={loading} className="!rounded-xl !font-semibold">
                  Create account
                </Button>
              </Item>
                </Form>
                <p className="mb-0 text-sm text-slate-500">Already registered? <Link className="font-semibold" to="/login">Sign in</Link></p>
              </>
            )}
          </Card>
        </div>
      </section>
    </Homelayout>
  );
};

export default Signup;
