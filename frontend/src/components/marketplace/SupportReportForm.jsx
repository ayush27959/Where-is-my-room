
import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Select,
  message,
} from "antd";
import {
  MailOutlined,
  PhoneOutlined,
  SafetyOutlined,
  FileSearchOutlined,
  SendOutlined,
  WarningOutlined,
  WhatsAppOutlined,
} from "@ant-design/icons";
import http from "../../utils/http";
import { useLanguage } from "../../context/LanguageContextCore";
import "./SupportReportForm.css";

const SupportReportForm = ({ compact = false }) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const { t } = useLanguage();

  const submitReport = async (values) => {
    try {
      setSubmitting(true);

      const { data } = await http.post("/api/support/reports", values);

      message.success(`${data.message}. Reference: ${data.reportId}`);
      form.resetFields();
      if (compact) setReportOpen(false);
    } catch (error) {
      message.error(
        error.response?.data?.message || "Unable to send your report"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const reportForm = (
    <div className="support-page-wrapper">
      <Card className="support-report-card" bordered={false}>
        {/* Header */}
        <div className="support-hero">
          <div className="support-hero-icon">
            <SafetyOutlined />
          </div>

          <span className="support-eyebrow">
            {t("We take safety seriously")}
          </span>

          <h2 id={compact ? "support-report-modal-heading" : "help-support-heading"}>
            {t("Help & support")}
          </h2>

          <p>
            {t(
              "Report suspected fraud, unsafe behavior, or a crime connected to a listing or account."
            )}
          </p>

          <div className="support-trust-note">
            <SafetyOutlined />
            <span>{t("Your report helps keep our community safer")}</span>
          </div>
        </div>

        {/* Contact Cards */}
        <div
          className="support-contact-grid"
          aria-label={t("Contact support directly")}
        >
          <a
            className="support-contact-option support-email-card"
            href="mailto:ayushkumar@gmail.com"
          >
            <div className="support-contact-icon">
              <MailOutlined />
            </div>

            <div className="support-contact-content">
              <span className="support-contact-label">
                {t("Email support")}
              </span>
              <strong>ayushkumar@gmail.com</strong>
              <small>{t("Send us an email anytime")}</small>
            </div>
          </a>

          <div className="support-contact-option support-phone-card">
            <div className="support-contact-icon">
              <PhoneOutlined />
            </div>

            <div className="support-contact-content">
              <span className="support-contact-label">
                {t("Call or WhatsApp")}
              </span>
              <strong>+91 70799 19291</strong>
              <small>{t("Chat with our support team")}</small>
            </div>

            <Button
              className="support-whatsapp-btn"
              href="https://wa.me/917079919291"
              target="_blank"
              rel="noopener noreferrer"
              icon={<WhatsAppOutlined />}
            >
              {t("WhatsApp")}
            </Button>
          </div>
        </div>

        {/* Warning */}
        <Alert
          className="support-emergency-alert"
          type="warning"
          showIcon
          icon={<WarningOutlined />}
          message={t("This form is not an emergency service")}
          description={t(
            "If someone is in immediate danger, contact local emergency services. Reports go to the site admin team and do not automatically contact police or disable an account."
          )}
        />

        {/* Form Header */}
        <div className="support-form-header">
          <div className="support-form-header-icon">
            <FileSearchOutlined />
          </div>

          <div>
            <h3>{t("Submit a report")}</h3>
            <p>
              {t(
                "Fill in the details below so our admin team can review your concern."
              )}
            </p>
          </div>
        </div>

        {/* Report Form */}
        <Form
          form={form}
          layout="vertical"
          onFinish={submitReport}
          className="support-report-form"
          requiredMark="optional"
        >
          <div className="support-form-grid">
            <Form.Item
              name="category"
              label={t("What are you reporting?")}
              rules={[
                {
                  required: true,
                  message: t("Choose a report category"),
                },
              ]}
            >
              <Select
                size="large"
                placeholder={t("Select a category")}
                options={[
                  {
                    value: "fraud",
                    label: t("Suspected fraud or scam"),
                  },
                  {
                    value: "safety",
                    label: t("Safety concern"),
                  },
                  {
                    value: "crime",
                    label: t("Crime or illegal activity"),
                  },
                  {
                    value: "other",
                    label: t("Other concern"),
                  },
                ]}
              />
            </Form.Item>

            <Form.Item
              name="reportedAccountContact"
              label={t("Reported account email or phone (optional)")}
            >
              <Input
                size="large"
                maxLength={160}
                placeholder={t("If known")}
              />
            </Form.Item>

            <Form.Item
              name="listingUrl"
              label={t("Listing link (optional)")}
            >
              <Input
                size="large"
                maxLength={500}
                placeholder={t("Paste the room listing URL")}
              />
            </Form.Item>

            <Form.Item
              name="reporterContact"
              label={t("Your email or phone (optional)")}
            >
              <Input
                size="large"
                maxLength={160}
                placeholder={t("Only if you want the admin team to follow up")}
              />
            </Form.Item>

            <Form.Item
              name="details"
              label={t("What happened?")}
              className="support-details-field"
              rules={[
                {
                  required: true,
                  message: t("Describe what happened"),
                },
                {
                  min: 20,
                  message: t(
                    "Add at least 20 characters so the team can understand the concern"
                  ),
                },
                {
                  max: 4000,
                  message: t("Keep your description under 4,000 characters"),
                },
              ]}
            >
              <Input.TextArea
                rows={6}
                maxLength={4000}
                showCount
                placeholder={t(
                  "Share relevant facts, dates, and details. Do not include passwords, payment PINs, or unnecessary sensitive information."
                )}
              />
            </Form.Item>
          </div>

          {/* Submit */}
          <div className="support-submit-area">
            <div className="support-submit-note">
              <SafetyOutlined />
              <span>
                {t("Your information will be reviewed by the admin team.")}
              </span>
            </div>

            <Button
              type="primary"
              htmlType="submit"
              loading={submitting}
              icon={!submitting && <SendOutlined />}
              className="support-submit-btn"
            >
              {t("Send report to admin")}
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );

  if (!compact) return reportForm;

  return (
    <>
      <div className="support-footer-bar">
        <div className="support-footer-copy">
          <h2 id="help-support-heading">{t("Help & support")}</h2>
          <p>{t("Need help or want to report a concern?")}</p>
        </div>
        <div className="support-footer-actions">
          <a href="mailto:ayushkumar@gmail.com" className="support-footer-link">
            <MailOutlined />
            {t("Email support")}
          </a>
          <a
            href="https://wa.me/917079919291"
            target="_blank"
            rel="noopener noreferrer"
            className="support-footer-link"
          >
            <WhatsAppOutlined />
            {t("WhatsApp")}
          </a>
          <Button
            type="primary"
            icon={<SafetyOutlined />}
            onClick={() => setReportOpen(true)}
            className="support-footer-report-btn"
          >
            {t("Report a concern")}
          </Button>
        </div>
      </div>
      <Modal
        open={reportOpen}
        onCancel={() => setReportOpen(false)}
        footer={null}
        title={null}
        width={960}
        aria-labelledby="support-report-modal-heading"
      >
        {reportForm}
      </Modal>
    </>
  );
};

export default SupportReportForm;
