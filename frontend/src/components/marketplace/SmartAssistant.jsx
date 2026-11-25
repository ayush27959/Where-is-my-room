import { useEffect, useRef, useState } from "react";
import { Button, Input, message } from "antd";
import {
  ArrowRightOutlined,
  CloseOutlined,
  HomeOutlined,
  RobotOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { Link, useNavigate } from "react-router-dom";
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
  const navigate = useNavigate();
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
      const { data } = await http.post("/api/assistant/chat", {
        message: question,
      });
      setMessages((current) => [
        ...current,
        { role: "assistant", text: data.reply, properties: data.properties },
      ]);
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "The assistant could not reach the listings"
      );
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: "I couldn’t check the listings right now. Please try again in a moment.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const suggestions =
    language === "hi"
      ? ["मथुरा में ₹8,000 से कम का कमरा", "वृंदावन में पीजी"]
      : ["Room in Mathura under ₹8,000", "PG in Vrindavan"];

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      {/* Responsive Chat Panel */}
      {open && (
        <section
          aria-label={t("Room-finding assistant")}
          className="fixed inset-x-3 bottom-20 z-50 flex max-h-[calc(100dvh-6.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/20 sm:inset-auto sm:bottom-22 sm:right-6 sm:h-[540px] sm:max-h-[calc(100dvh-7.5rem)] sm:w-[390px] sm:rounded-3xl"
        >
          {/* Header */}
          <header className="flex shrink-0 items-center justify-between gap-3 bg-gradient-to-r from-teal-800 via-teal-900 to-slate-900 px-4 py-3.5 text-white">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-base text-teal-200 backdrop-blur-xs">
                <RobotOutlined />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-teal-900 bg-emerald-400" />
              </div>
              <div className="min-w-0">
                <strong className="block truncate text-sm font-bold leading-tight text-white">
                  {t("Room-finding assistant")}
                </strong>
                <span className="block truncate text-[11px] text-teal-200/85">
                  {t("Free · checks available listings")}
                </span>
              </div>
            </div>

            <Button
              type="text"
              size="small"
              aria-label={t("Close assistant")}
              icon={<CloseOutlined className="text-sm text-white/80" />}
              onClick={() => setOpen(false)}
              className="!flex !h-8 !w-8 !shrink-0 !items-center !justify-center !rounded-lg hover:!bg-white/15"
            />
          </header>

          {/* Scrollable Messages Feed */}
          <div
            className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-3.5 sm:p-4"
            aria-live="polite"
          >
            {messages.map((item, index) => {
              const isUser = item.role === "user";
              return (
                <div
                  key={`${item.role}-${index}`}
                  className={`flex flex-col ${
                    isUser ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-[13px] ${
                      isUser
                        ? "rounded-br-sm bg-teal-700 text-white shadow-2xs"
                        : "rounded-bl-sm border border-slate-200/80 bg-white text-slate-700 shadow-2xs"
                    }`}
                  >
                    <p className="mb-0 whitespace-pre-line">
                      {item.text === welcome.text ? t(welcome.text) : item.text}
                    </p>
                  </div>

                  {/* Property Match Cards */}
                  {item.properties?.length > 0 && (
                    <div className="mt-2 w-full max-w-[92%] space-y-2">
                      {item.properties.map((property) => (
                        <Link
                          key={property._id}
                          to={`/properties/${property._id}`}
                          onClick={(event) => {
                            setOpen(false);
                            let user;
                            try {
                              user = JSON.parse(
                                sessionStorage.getItem("userInfo") || "null"
                              );
                            } catch {
                              user = null;
                            }
                            if (!user?.id) {
                              event.preventDefault();
                              navigate("/login", {
                                state: {
                                  from: `/properties/${property._id}?book=1`,
                                },
                              });
                            }
                          }}
                          className="group flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/90 bg-white p-2.5 no-underline shadow-2xs transition-all hover:border-teal-600/50 hover:bg-teal-50/30"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                              <HomeOutlined className="text-xs" />
                            </span>
                            <div className="min-w-0">
                              <strong className="block truncate text-xs font-bold text-slate-900 group-hover:text-teal-700">
                                {property.title}
                              </strong>
                              <small className="block truncate text-[11px] text-slate-500">
                                {property.isDemo
                                  ? `${t("Sample listing")} · `
                                  : ""}
                                {property.locality}, {property.city} ·{" "}
                                <span className="font-semibold text-teal-700">
                                  ₹
                                  {Number(property.monthlyRent).toLocaleString(
                                    "en-IN"
                                  )}
                                  /mo
                                </span>
                              </small>
                            </div>
                          </div>
                          <ArrowRightOutlined className="shrink-0 text-xs text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Typing Indicator */}
            {loading && (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-2xs">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:-0.3s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:-0.15s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600" />
                </div>
              </div>
            )}

            <div ref={endOfMessages} />
          </div>

          {/* Quick Suggestion Chips */}
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-t border-slate-100 bg-white px-3 py-2 no-scrollbar">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => sendMessage(suggestion)}
                disabled={loading}
                className="shrink-0 rounded-full border border-teal-200/80 bg-teal-50/60 px-2.5 py-1 text-[11px] font-medium text-teal-800 transition-colors hover:border-teal-600 hover:bg-teal-100/70 disabled:opacity-50"
              >
                {suggestion}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            className="flex shrink-0 items-center gap-2 border-t border-slate-200/80 bg-white p-2.5 sm:p-3"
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
              className="!h-10 !rounded-xl !border-slate-200 !bg-slate-50/70 focus:!bg-white !text-base sm:!text-sm"
            />
            <Button
              type="primary"
              htmlType="submit"
              aria-label={t("Send message")}
              icon={<SendOutlined />}
              disabled={!draft.trim() || loading}
              className="!flex !h-10 !w-10 !shrink-0 !items-center !justify-center !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 disabled:!bg-slate-200"
            />
          </form>

          {/* Disclaimer */}
          <p className="mb-0 shrink-0 border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-center text-[10px] leading-tight text-slate-400">
            {t(
              "Matches are based on current listings. Always verify details with the owner."
            )}
          </p>
        </section>
      )}

      {/* Floating Launcher Button */}
      <Button
        type="primary"
        size="large"
        aria-label={t(
          open
            ? "Close room-finding assistant"
            : "Open room-finding assistant"
        )}
        icon={open ? <CloseOutlined className="text-lg" /> : <RobotOutlined className="text-lg" />}
        onClick={() => setOpen((current) => !current)}
        className="!flex !h-13 !w-13 sm:!h-14 sm:!w-14 !items-center !justify-center !rounded-full !border-2 !border-white/20 !bg-gradient-to-br !from-teal-600 !to-teal-800 hover:!from-teal-700 hover:!to-teal-900 !shadow-xl !shadow-teal-900/30 transition-transform duration-200 hover:!scale-105"
      />
    </div>
  );
};

export default SmartAssistant;