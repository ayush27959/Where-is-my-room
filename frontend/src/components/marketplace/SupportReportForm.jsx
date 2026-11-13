import { useState } from "react";
import { Alert, Button, Card, Form, Input, Select, message } from "antd";
import { MailOutlined, PhoneOutlined } from "@ant-design/icons";
import http from "../../utils/http";
import { useLanguage } from "../../context/LanguageContextCore";

const SupportReportForm = () => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const { t } = useLanguage();

  const submitReport = async (values) => {
    try {
      setSubmitting(true);
      const { data } = await http.post("/api/support/reports", values);
      message.success(`${data.message}. Reference: ${data.reportId}`);
      form.resetFields();
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to send your report");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="support-report-card">
      <div className="results-heading">
        <div>
          <span className="eyebrow">{t("We take safety seriously")}</span>
          <h2 id="help-support-heading">{t("Help & support")}</h2>
          <p>{t("Report suspected fraud, unsafe behavior, or a crime connected to a listing or account.")}</p>
        </div>
      </div>
      <div className="support-contact-options" aria-label={t("Contact support directly")}>
        <a className="support-contact-option" href="mailto:ayushkumar@gmail.com">
          <span className="support-contact-icon"><MailOutlined /></span>
          <span>
            <small>{t("Email support")}</small>
            <strong>ayushkumar@gmail.com</strong>
          </span>
        </a>
        <div className="support-contact-option">
          <span className="support-contact-icon support-whatsapp-icon"><PhoneOutlined /></span>
          <span>
            <small>{t("Call or WhatsApp")}</small>
            <strong>+91 70799 19291</strong>
          </span>
          <Button
            type="primary"
            size="small"
            href="https://wa.me/917079919291"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("WhatsApp")}
          </Button>
        </div>
      </div>
      <Alert
        className="mb-4"
        type="warning"
        showIcon
        message={t("This form is not an emergency service")}
        description={t("If someone is in immediate danger, contact local emergency services. Reports go to the site admin team and do not automatically contact police or disable an account.")}
      />
      <Form
        form={form}
        layout="vertical"
        onFinish={submitReport}
        className="grid gap-x-4 md:grid-cols-2"
      >
        <Form.Item
          name="category"
          label={t("What are you reporting?")}
          rules={[{ required: true, message: t("Choose a report category") }]}
        >
          <Select
            placeholder={t("Select a category")}
            options={[
              { value: "fraud", label: t("Suspected fraud or scam") },
              { value: "safety", label: t("Safety concern") },
              { value: "crime", label: t("Crime or illegal activity") },
              { value: "other", label: t("Other concern") },
            ]}
          />
        </Form.Item>
        <Form.Item name="reportedAccountContact" label={t("Reported account email or phone (optional)")}>
          <Input maxLength={160} placeholder={t("If known")} />
        </Form.Item>
        <Form.Item name="listingUrl" label={t("Listing link (optional)")}>
          <Input maxLength={500} placeholder={t("Paste the room listing URL")} />
        </Form.Item>
        <Form.Item name="reporterContact" label={t("Your email or phone (optional)")}>
          <Input maxLength={160} placeholder={t("Only if you want the admin team to follow up")} />
        </Form.Item>
        <Form.Item
          name="details"
          label={t("What happened?")}
          className="md:col-span-2"
          rules={[
            { required: true, message: t("Describe what happened") },
            { min: 20, message: t("Add at least 20 characters so the team can understand the concern") },
            { max: 4000, message: t("Keep your description under 4,000 characters") },
          ]}
        >
          <Input.TextArea
            rows={5}
            maxLength={4000}
            showCount
            placeholder={t("Share relevant facts, dates, and details. Do not include passwords, payment PINs, or unnecessary sensitive information.")}
          />
        </Form.Item>
        <Form.Item className="md:col-span-2">
          <Button type="primary" htmlType="submit" loading={submitting}>
            {t("Send report to admin")}
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
};

export default SupportReportForm;
