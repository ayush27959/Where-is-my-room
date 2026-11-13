import { useEffect, useRef, useState } from "react";
import { Button, Input, Spin, message } from "antd";
import {
  ArrowRightOutlined,
  CloseOutlined,
  RobotOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { Link } from "react-router-dom";
import http from "../../utils/http";
import { useLanguage } from "../../context/LanguageContextCore";

const welcome = {
  role: "assistant",
  text: "Hi! Tell me the city or PIN code, the kind of place you need, and your monthly budget. I’ll check the available listings for you.",
};

const SmartAssistant = () => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState([welcome]);
  const [loading, setLoading] = useState(false);
  const endOfMessages = useRef(null);
  const { t, language } = useLanguage();

  useEffect(() => {
    endOfMessages.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  const sendMessage = async (text = draft) => {
    const question = text.trim();
    if (!question || loading) return;
    setMessages((current) => [...current, { role: "user", text: question }]);
    setDraft("");
    setLoading(true);
    try {
      const { data } = await http.post("/api/assistant/chat", { message: question });
      setMessages((current) => [
        ...current,
        { role: "assistant", text: data.reply, properties: data.properties },
      ]);
    } catch (error) {
      message.error(error.response?.data?.message || "The assistant could not reach the listings");
      setMessages((current) => [
        ...current,
        { role: "assistant", text: "I couldn’t check the listings right now. Please try again in a moment." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="smart-assistant">
      {open && (
        <section className="assistant-panel" aria-label={t("Room-finding assistant")}>
          <header className="assistant-header">
            <div className="assistant-avatar"><RobotOutlined /></div>
            <div>
              <strong>{t("Room-finding assistant")}</strong>
              <span>{t("Free · checks available listings")}</span>
            </div>
            <Button
              type="text"
              aria-label={t("Close assistant")}
              icon={<CloseOutlined />}
              onClick={() => setOpen(false)}
            />
          </header>
          <div className="assistant-messages" aria-live="polite">
            {messages.map((item, index) => (
              <div key={`${item.role}-${index}`} className={`assistant-message assistant-message-${item.role}`}>
                <p>{item.text === welcome.text ? t(welcome.text) : item.text}</p>
                {item.properties?.map((property) => (
                  <Link
                    key={property._id}
                    to={`/properties/${property._id}`}
                    className="assistant-property"
                    onClick={() => setOpen(false)}
                  >
                    <span>
                      <strong>{property.title}</strong>
                      <small>
                        {property.isDemo ? `${t("Sample listing")} · ` : ""}
                        {property.locality}, {property.city} · ₹{Number(property.monthlyRent).toLocaleString("en-IN")}/mo
                      </small>
                    </span>
                    <ArrowRightOutlined />
                  </Link>
                ))}
              </div>
            ))}
            {loading && <Spin size="small" />}
            <div ref={endOfMessages} />
          </div>
          <div className="assistant-suggestions">
            {(language === "hi"
              ? ["मथुरा में ₹8,000 से कम का कमरा", "वृंदावन में पीजी"]
              : ["Room in Mathura under ₹8,000", "PG in Vrindavan"]).map((suggestion) => (
              <button key={suggestion} type="button" onClick={() => sendMessage(suggestion)} disabled={loading}>
                {suggestion}
              </button>
            ))}
          </div>
          <form
            className="assistant-input-row"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
          >
            <Input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t("City, PIN, type, budget...")}
              maxLength={500}
              aria-label={t("Ask about available rooms")}
              disabled={loading}
            />
            <Button
              type="primary"
              htmlType="submit"
              aria-label={t("Send message")}
              icon={<SendOutlined />}
              disabled={!draft.trim() || loading}
            />
          </form>
          <p className="assistant-disclaimer">{t("Matches are based on current listings. Always verify details with the owner.")}</p>
        </section>
      )}
      <Button
        type="primary"
        shape="circle"
        size="large"
        className="assistant-launcher"
        aria-label={t(open ? "Close room-finding assistant" : "Open room-finding assistant")}
        icon={open ? <CloseOutlined /> : <RobotOutlined />}
        onClick={() => setOpen((current) => !current)}
      />
    </div>
  );
};

export default SmartAssistant;
