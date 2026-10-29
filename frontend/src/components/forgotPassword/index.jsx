import { LockOutlined, UserOutlined } from "@ant-design/icons";
import { Form, Input, Card, Button } from "antd";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { toast } from "react-toastify";
import SecondPagelayout from "../../layout/SecondPagelayout";
import http from "../../utils/http";
import { useLanguage } from "../../context/LanguageContextCore";

const { Item } = Form;

const ForgotPassword = () => {
  const { t } = useLanguage();
  const [ForgotForm] = Form.useForm();
  const [rePassword] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const [params] = useSearchParams();
  const [token, setToken] = useState(null);

  useEffect(() => {
    const tok = params.get("token");
    if (tok) {
      checkToken(tok);
    } else {
      setToken(null);
    }
  }, [params]);

  const checkToken = async (tok) => {
    try {
      await http.post(
        "/api/user/verify-token",
        {},
        {
          headers: {
            Authorization: `Bearer ${tok}`,
          },
        }
      );
      setToken(tok);
    } catch {
      setToken(null);
    }
  };

  const onFinish = async (values) => {
    try {
      setLoading(true);
      await http.post("/api/user/forgot-password", values);
      toast.success("Please check your email for reset instructions");
    } catch (err) {
      toast.error(err.response ? err.response.data.message : err.message);
    } finally {
      setLoading(false);
    }
  };

  const onChangePassword = async (values) => {
    try {
      if (values.password !== values.rePassword) {
        return toast.warning("Passwords do not match");
      }

      setLoading(true);

      await http.put("/api/user/change-password", values, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      toast.success("Password changed successfully, please login with your new password");
      setTimeout(() => {
        navigate("/home");
      }, 3000);
    } catch (err) {
      toast.error(err.response ? err.response.data.message : err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SecondPagelayout>
      <div className="flex">
        <div className="w-1/2 hidden md:flex items-center justify-center">
          <img
            src="/room-placeholder.svg"
            alt="A home"
            className="w-4/5 object-contain"
          />
        </div>

        <div className="w-full md:w-1/2 flex items-center justify-center p-2 md:p-6 bg-white">
          <Card className="w-full max-w-sm shadow-xl">
            <h2 className="font-bold text-[#BD5EBD] text-2xl text-center mb-6">
              {t(token ? "Change Password" : "Forgot Password")}
            </h2>

            {token ? (
              <Form layout="vertical" onFinish={onChangePassword} form={rePassword}>
                <Item name="password" label={t("Password")} rules={[{ required: true }]}>
                  <Input.Password prefix={<LockOutlined />} placeholder={t("Enter your new password")} />
                </Item>

                <Item name="rePassword" label={t("Re-enter Password")} rules={[{ required: true }]}>
                  <Input.Password prefix={<LockOutlined />} placeholder={t("Re-enter your password")} />
                </Item>

                <Item>
                  <Button type="primary" htmlType="submit" block loading={loading} className="!bg-[#BD5EBD]">
                    {t("Change Password")}
                  </Button>
                </Item>
              </Form>
            ) : (
              <>
                <p className="mb-4 text-sm text-slate-600">
                  {t("Enter the email on your account. We’ll send a password-reset link that expires after 15 minutes.")}
                </p>
                <Form layout="vertical" onFinish={onFinish} form={ForgotForm}>
                  <Item name="email" label={t("Email")} rules={[{ required: true, type: "email" }]}>
                    <Input prefix={<UserOutlined />} placeholder="you@example.com" />
                  </Item>

                  <Item>
                    <Button type="primary" htmlType="submit" block loading={loading} className="!bg-[#BD5EBD]">
                      {t("Send reset link")}
                    </Button>
                  </Item>
                </Form>
              </>
            )}

            <div className="flex justify-between">
              <Link to="/home" className="text-[#BD5EBD] font-bold underline">
                {t("Sign in")}
              </Link>

              <Link to="/signup" className="text-[#BD5EBD] font-bold underline">
                Don?t have an account?
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </SecondPagelayout>
  );
};

export default ForgotPassword;
