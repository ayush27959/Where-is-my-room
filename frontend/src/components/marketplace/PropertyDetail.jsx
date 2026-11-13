import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Checkbox, DatePicker, Descriptions, Form, Input, Modal, Radio, Rate, Spin, Tag, message } from "antd";
import {
  ArrowLeftOutlined,
  BankOutlined,
  CheckCircleFilled,
  CreditCardOutlined,
  EnvironmentOutlined,
  HeartOutlined,
  QrcodeOutlined,
  WhatsAppOutlined,
} from "@ant-design/icons";
import { Link, useNavigate, useParams } from "react-router-dom";
import http from "../../utils/http";
import { LanguageSelector } from "../../context/LanguageContext";
import { useLanguage } from "../../context/LanguageContextCore";

const readUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("userInfo") || "null");
  } catch {
    return null;
  }
};

const normalizeWhatsAppNumber = (phone) => {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15 && !digits.startsWith("0")) return digits;
  return "";
};

const getApproximateLocation = () => new Promise((resolve) => {
  if (!navigator.geolocation) {
    resolve(null);
    return;
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => resolve({
      latitude: Number(coords.latitude.toFixed(3)),
      longitude: Number(coords.longitude.toFixed(3)),
    }),
    () => resolve(null),
    { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
  );
});

const PropertyDetail = () => {
  const { id } = useParams();
  const propertyRequestId = useRef(0);
  const propertyLoading = useRef(false);
  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [visitOpen, setVisitOpen] = useState(false);
  const [visitSubmitting, setVisitSubmitting] = useState(false);
  const [visitSent, setVisitSent] = useState(false);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingSent, setBookingSent] = useState(false);
  const [bookingReceipt, setBookingReceipt] = useState(null);
  const [inquiryWhatsAppUrl, setInquiryWhatsAppUrl] = useState("");
  const [bookingWhatsAppUrl, setBookingWhatsAppUrl] = useState("");
  const [saved, setSaved] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [reviewSummary, setReviewSummary] = useState({ average: 0, total: 0 });
  const [reviewLoading, setReviewLoading] = useState(false);
  const [form] = Form.useForm();
  const [bookingForm] = Form.useForm();
  const [visitForm] = Form.useForm();
  const [reviewForm] = Form.useForm();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const user = readUser();
  const requesterName = user?.fullname || "A renter";
  const isAuthenticated = Boolean(user?.id);

  const loadProperty = useCallback(async ({ quiet = false } = {}) => {
    if (quiet && propertyLoading.current) return;
    const currentRequest = ++propertyRequestId.current;
    try {
      if (!quiet) {
        propertyLoading.current = true;
        setLoading(true);
      }
      const { data } = await http.get(`/api/properties/${id}`);
      if (currentRequest !== propertyRequestId.current) return;
      setProperty(data);
    } catch (error) {
      if (currentRequest !== propertyRequestId.current) return;
      if (error.response?.status === 404) {
        setProperty(null);
      } else if (!quiet) {
        message.error(error.response?.data?.message || "Could not load this listing");
      } else {
        console.error("Listing availability refresh failed:", error);
      }
    } finally {
      if (currentRequest === propertyRequestId.current && !quiet) {
        propertyLoading.current = false;
        setLoading(false);
      }
    }
  }, [id]);

  const loadReviews = useCallback(async () => {
    try {
      const { data } = await http.get(`/api/reviews/${id}`);
      setReviews(data.data);
      setReviewSummary({ average: data.average, total: data.total });
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to load reviews");
    }
  }, [id]);

  useEffect(() => {
    loadProperty();
  }, [loadProperty]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") loadProperty({ quiet: true });
    };
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") loadProperty({ quiet: true });
    }, 15000);

    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadProperty]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    if (!isAuthenticated) return;
    http.get("/api/user/favorites")
      .then(({ data }) => setSaved(data.some((item) => item._id === id)))
      .catch((error) => message.error(error.response?.data?.message || "Unable to load saved places"));
  }, [id, isAuthenticated]);

  const toggleSaved = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    try {
      setSaving(true);
      const { data } = await http.put(`/api/user/favorites/${id}`);
      setSaved(data.isFavorite);
      message.success(data.isFavorite ? "Saved to your shortlist" : "Removed from saved places");
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to update saved places");
    } finally {
      setSaving(false);
    }
  };

  const sendInquiry = async (values) => {
    if (!user) {
      navigate("/login");
      return;
    }
    const whatsappNumber = normalizeWhatsAppNumber(property.contactPhone);

    try {
      setSubmitting(true);
      const location = values.shareLocation ? await getApproximateLocation() : null;
      if (values.shareLocation && !location) {
        message.warning("Location permission was unavailable; your enquiry will be sent without a location pin.");
      }
      let requester = user;
      if (!requester.mobile) {
        try {
          requester = (await http.get("/api/user/profile")).data;
        } catch (profileError) {
          console.error("Renter profile could not be loaded for WhatsApp contact:", profileError);
        }
      }
      await http.post("/api/inquiries", { propertyId: id, message: values.message });
      setInquirySent(true);
      const text = [
        "Hello, I sent an enquiry through Where Is My Room.",
        `Room: ${property.title} — ${property.locality}, ${property.city}`,
        `My name: ${requester.fullname || requesterName}`,
        requester.mobile ? `My phone: ${requester.mobile}` : "",
        requester.email ? `My email: ${requester.email}` : "",
        `Enquiry: ${values.message.trim()}`,
        location ? `My one-time approximate location: https://maps.google.com/?q=${location.latitude},${location.longitude}` : "",
        `Listing: ${window.location.origin}/properties/${id}`,
      ].filter(Boolean).join("\n");
      const whatsappUrl = whatsappNumber
        ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`
        : "";
      setInquiryWhatsAppUrl(whatsappUrl);
      if (!whatsappNumber) {
        message.warning("Enquiry saved in the app, but this listing has no valid WhatsApp contact number.");
      } else {
        message.success("Enquiry saved in the app. Tap “Open WhatsApp” and press Send to message the owner.");
      }
      form.resetFields();
    } catch (error) {
      message.error(error.response?.data?.message || "Could not send your enquiry");
    } finally {
      setSubmitting(false);
    }
  };

  const requestBooking = async (values) => {
    if (!user) {
      navigate("/login");
      return;
    }
    const whatsappNumber = normalizeWhatsAppNumber(property.contactPhone);

    try {
      setBookingSubmitting(true);
      const location = values.shareLocation ? await getApproximateLocation() : null;
      if (values.shareLocation && !location) {
        message.warning("Location permission was unavailable; your booking request will be sent without a location pin.");
      }
      let requester = user;
      if (!requester.mobile) {
        try {
          requester = (await http.get("/api/user/profile")).data;
        } catch (profileError) {
          console.error("Renter profile could not be loaded for WhatsApp contact:", profileError);
        }
      }
      const { data: booking } = await http.post("/api/bookings", {
        propertyId: id,
        message: values.message || "",
        paymentMethod: values.paymentMethod,
      });
      setBookingSent(true);
      setBookingReceipt(booking);
      const text = [
        "Hello, I sent a room booking request through Where Is My Room.",
        `Room: ${property.title} — ${property.locality}, ${property.city}`,
        `My name: ${requester.fullname || requesterName}`,
        requester.mobile ? `My phone: ${requester.mobile}` : "",
        requester.email ? `My email: ${requester.email}` : "",
        values.message?.trim() ? `Message: ${values.message.trim()}` : "",
        "The ₹500 payment shown was a demo simulation only. No money was charged.",
        location ? `My one-time approximate location: https://maps.google.com/?q=${location.latitude},${location.longitude}` : "",
        `Listing: ${window.location.origin}/properties/${id}`,
      ].filter(Boolean).join("\n");
      const whatsappUrl = whatsappNumber
        ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`
        : "";
      setBookingWhatsAppUrl(whatsappUrl);
      if (!whatsappNumber) {
        message.warning("Booking request saved. This listing has no valid WhatsApp contact number.");
      } else {
        message.success("Booking request saved. Tap “Open WhatsApp” and press Send to message the owner.");
      }
      bookingForm.resetFields();
    } catch (error) {
      message.error(error.response?.data?.message || "Could not send your booking request");
    } finally {
      setBookingSubmitting(false);
    }
  };

  const requestVisit = async (values) => {
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      setVisitSubmitting(true);
      await http.post("/api/visits", {
        propertyId: id,
        scheduledAt: values.scheduledAt.toISOString(),
        message: values.message || "",
      });
      setVisitSent(true);
      visitForm.resetFields();
      message.success("Visit request sent. The owner will confirm or decline it.");
    } catch (error) {
      message.error(error.response?.data?.message || "Could not send your visit request");
    } finally {
      setVisitSubmitting(false);
    }
  };

  const sendReview = async (values) => {
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      setReviewLoading(true);
      await http.post(`/api/reviews/${id}`, values);
      message.success("Thank you for sharing your experience");
      reviewForm.resetFields();
      await loadReviews();
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to submit your review");
    } finally {
      setReviewLoading(false);
    }
  };

  if (loading) return <div className="marketplace-loading"><Spin size="large" /></div>;
  if (!property) {
    return (
      <main className="property-detail-page">
        <Alert type="warning" message={t("This place is no longer available")} showIcon />
        <Link to="/">{t("Back to search")}</Link>
      </main>
    );
  }

  const propertyDestination = [
    property.address,
    property.locality,
    property.city,
    property.state,
    property.postalCode,
  ].filter(Boolean).join(", ");
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(propertyDestination)}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(propertyDestination)}&travelmode=driving`;

  return (
    <div className="marketplace">
      <header className="marketplace-header">
        <Link to="/" className="marketplace-brand"><span className="app-brand-mark">W</span><span>Where Is My Room</span></Link>
        <div className="flex items-center gap-2">
          <LanguageSelector />
          <Link to="/"><Button icon={<ArrowLeftOutlined />}>{t("Back to search")}</Button></Link>
        </div>
      </header>
      <main className="property-detail-page">
        <div className="property-detail-main">
          <img
            className="property-detail-image"
            src={property.images?.[0] || "/room-placeholder.svg"}
            alt={property.title}
            onError={(event) => { event.currentTarget.src = "/room-placeholder.svg"; }}
          />
          <div className="property-detail-heading">
            <div>
              <div className="mb-3 flex flex-wrap gap-2">
                <Tag color="cyan">{t(property.propertyType)}</Tag>
              </div>
              <h1>{property.title}</h1>
              <a href={mapUrl} target="_blank" rel="noreferrer" className="property-address">
                <EnvironmentOutlined /> {property.locality}, {property.city} · {t("View on map")}
              </a>
              <div className="mt-3">
                <Button
                  icon={<EnvironmentOutlined />}
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("Get directions")}
                </Button>
                <p className="mt-2 text-xs text-gray-500">
                  {t("Google Maps opens with this place as your destination. Choose your starting point there if asked.")}
                </p>
              </div>
            </div>
            <div className="property-rent">
              <strong>₹ {Number(property.monthlyRent).toLocaleString("en-IN")}</strong>
              <span>{t("per month")}</span>
            </div>
          </div>

          <Card title={t("About this place")}>
            <p className="property-description">{property.description}</p>
            <Descriptions column={{ xs: 1, sm: 2 }} className="mt-5">
              <Descriptions.Item label={t("Property type")}>{t(property.propertyType)}</Descriptions.Item>
              <Descriptions.Item label={t("Furnishing")}>{t(property.furnishing)}</Descriptions.Item>
              <Descriptions.Item label={t("Bedrooms")}>{property.bedrooms}</Descriptions.Item>
              <Descriptions.Item label={t("Security deposit")}>₹ {Number(property.securityDeposit || 0).toLocaleString("en-IN")}</Descriptions.Item>
              {property.availableFrom && <Descriptions.Item label={t("Available from")}>{new Date(property.availableFrom).toLocaleDateString()}</Descriptions.Item>}
              {property.address && <Descriptions.Item label={t("Address")}>{property.address}</Descriptions.Item>}
            </Descriptions>
            {property.amenities?.length > 0 && (
              <div className="mt-6">
                <h3 className="mb-3 font-semibold">{t("What this place offers")}</h3>
                <div className="flex flex-wrap gap-2">{property.amenities.map((item) => <Tag key={item}>{item}</Tag>)}</div>
              </div>
            )}
          </Card>

          <Card
            title={<>{t("Reviews")} ({reviewSummary.total})</>}
            extra={reviewSummary.total > 0 ? (
              <span className="flex items-center gap-2">
                <Rate disabled value={reviewSummary.average} allowHalf />
                <strong>{reviewSummary.average}</strong>
              </span>
            ) : null}
          >
            {reviews.length ? reviews.map((review) => (
              <div key={review._id} className="property-review">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>{review.reviewerId?.fullname || t("Renter")}</strong>
                  <div className="flex items-center gap-2">
                    <Rate disabled value={review.rating} />
                    {review.verifiedStay && <Tag color="success">{t("Verified enquiry")}</Tag>}
                  </div>
                </div>
                <p>{review.comment}</p>
              </div>
            )) : <p className="mb-0 text-slate-500">{t("No reviews yet.")}</p>}
            {user?.role === "tenant" || user?.role === "user" ? (
              <Form form={reviewForm} layout="vertical" onFinish={sendReview} className="mt-6 border-t border-slate-100 pt-5">
                <h3 className="font-semibold">{t("Stayed here? Share a review")}</h3>
                <Form.Item name="rating" label={t("Your rating")} rules={[{ required: true }]}>
                  <Rate />
                </Form.Item>
                <Form.Item name="comment" label={t("Your experience")} rules={[{ required: true, max: 1000 }]}>
                  <Input.TextArea rows={3} maxLength={1000} showCount placeholder={t("What should future renters know?")} />
                </Form.Item>
                <Button type="primary" htmlType="submit" loading={reviewLoading}>{t("Submit review")}</Button>
              </Form>
            ) : null}
          </Card>
        </div>

        <aside className="property-contact">
          <Card>
            <span className="text-sm text-slate-500">{t("Monthly rent")}</span>
            <div className="mb-5 mt-1 text-3xl font-bold text-slate-900">₹ {Number(property.monthlyRent).toLocaleString("en-IN")}</div>
            {property.contactPhone && (
              <a className="mb-4 block text-sm font-semibold" href={`tel:${property.contactPhone}`}>
                {t("Call owner")}: {property.contactPhone}
              </a>
            )}
            <h2 className="text-lg font-bold">{t("Interested in this place?")}</h2>
            <p className="text-sm leading-6 text-slate-500">{t("Send a note to the owner to ask a question or arrange a visit.")}</p>
            {inquirySent && (
              <Alert
                className="mb-4"
                type="success"
                showIcon
                message={t("Enquiry delivered")}
                description={(
                  <span>
                    {t("Your message is in the owner’s dashboard. Track replies in")}{" "}
                    <Link to="/app">{t("your dashboard")}</Link>.
                    {inquiryWhatsAppUrl && (
                      <div className="mt-3">
                        <Button
                          type="primary"
                          icon={<WhatsAppOutlined />}
                          href={inquiryWhatsAppUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {t("Open WhatsApp")}
                        </Button>
                        <p className="mb-0 mt-2 text-xs">{t("Review the draft in WhatsApp and press Send. The app cannot send it for you.")}</p>
                      </div>
                    )}
                  </span>
                )}
              />
            )}
            {bookingSent && (
              <Alert
                className="mb-4"
                type="success"
                showIcon
                message="Booking request sent"
                description={(
                  <div>
                    <p>The ₹500 payment was simulated only. No money was charged; wait for the owner to accept your request.</p>
                    {bookingWhatsAppUrl && (
                      <div className="mt-3">
                        <Button
                          type="primary"
                          icon={<WhatsAppOutlined />}
                          href={bookingWhatsAppUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open WhatsApp
                        </Button>
                        <p className="mb-0 mt-2 text-xs">Review the draft in WhatsApp and press Send.</p>
                      </div>
                    )}
                  </div>
                )}
              />
            )}
            {user ? (
              <Form form={form} layout="vertical" onFinish={sendInquiry} initialValues={{ shareLocation: false }}>
                <Form.Item name="message" rules={[{ required: true, message: t("Write a short message to the owner") }]}>
                  <Input.TextArea rows={4} maxLength={1200} showCount placeholder={t("Hi, is this place still available? I would like to arrange a visit.")} />
                </Form.Item>
                <Form.Item name="shareLocation" valuePropName="checked">
                  <Checkbox>{t("Include my one-time approximate GPS pin in WhatsApp (optional)")}</Checkbox>
                </Form.Item>
                <p className="mb-3 text-xs leading-5 text-slate-500">
                  {t("Your enquiry is saved to the owner’s app inbox. WhatsApp opens a draft for you to review and send; a phone number cannot reveal or track someone’s location.")}
                </p>
                <Button type="primary" htmlType="submit" loading={submitting} block>
                  {t("Send enquiry in app + WhatsApp")}
                </Button>
              </Form>
            ) : (
              <Link to="/login"><Button type="primary" block>{t("Sign in to contact owner")}</Button></Link>
            )}
            {["tenant", "user"].includes(user?.role) && (
              <Button
                className="mt-3"
                type="primary"
                block
                disabled={bookingSent}
                onClick={() => setBookingOpen(true)}
              >
                {t(bookingSent ? "Booking request sent" : "Request to book")}
              </Button>
            )}
            {["tenant", "user"].includes(user?.role) && (
              <Button
                className="mt-3"
                block
                disabled={visitSent}
                onClick={() => setVisitOpen(true)}
              >
                {t(visitSent ? "Visit request sent" : "Request a room visit")}
              </Button>
            )}
            {!user && (
              <div className="mt-3 flex flex-col gap-2">
                <Button block onClick={() => navigate("/login")}>{t("Sign in to request booking")}</Button>
                <Button block onClick={() => navigate("/login")}>{t("Sign in to request a visit")}</Button>
              </div>
            )}
            {user?.role === "owner" && (
              <Alert className="mt-3" type="info" showIcon message={t("Owner accounts cannot book listings.")} />
            )}
            <Button className="mt-3" icon={<HeartOutlined />} loading={saving} block onClick={toggleSaved}>
              {t(saved ? "Remove from saved places" : "Save for later")}
            </Button>
          </Card>
        </aside>
      </main>
      <Modal
        title={bookingReceipt ? "Booking request confirmation" : null}
        open={bookingOpen}
        onCancel={() => setBookingOpen(false)}
        footer={null}
        destroyOnHidden
        width={480}
      >
        {bookingReceipt ? (
          <div className="text-center">
            <CheckCircleFilled className="mb-3 text-5xl text-emerald-500" />
            <Tag color="gold">{t("DEMO PAYMENT")}</Tag>
            <h2 className="mb-1 mt-3 text-2xl font-bold">{t("Payment successful")}</h2>
            <p className="text-slate-500">{t("Your booking request is now waiting for the owner.")}</p>
            <div className="my-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left">
              <div className="flex justify-between py-2"><span>{t("Demo token")}</span><strong>₹500</strong></div>
              <div className="flex justify-between py-2"><span>{t("Method")}</span><strong className="capitalize">{t(bookingReceipt.payment?.method?.replace("_", " "))}</strong></div>
              <div className="flex justify-between py-2"><span>{t("Request reference")}</span><strong>…{bookingReceipt._id?.slice(-8)}</strong></div>
              <div className="flex justify-between py-2"><span>{t("Owner response")}</span><strong>{t("Pending")}</strong></div>
            </div>
            <Alert
              className="mb-4 text-left"
              type="warning"
              showIcon
              message={t("Demo only — no real money was charged")}
              description={t("This is a visual payment simulation, not a payment receipt. Your request is not confirmed until the owner accepts it.")}
            />
            {bookingWhatsAppUrl && (
              <a className="mb-4 block font-semibold" href={bookingWhatsAppUrl} target="_blank" rel="noreferrer">
                <WhatsAppOutlined /> {t("Send request details to owner")}
              </a>
            )}
            <Button type="primary" block onClick={() => setBookingOpen(false)}>{t("Done")}</Button>
          </div>
        ) : (
          <>
            <div className="mb-5 rounded-2xl bg-slate-900 p-5 text-white">
              <div className="flex items-center justify-between">
                <div className="text-lg font-bold">RoomPay</div>
                <Tag color="gold">{t("DEMO CHECKOUT")}</Tag>
              </div>
              <p className="mb-1 mt-4 text-sm text-slate-300">{property.title}</p>
              <div className="flex items-end justify-between">
                <span className="text-sm text-slate-300">{t("Booking token")}</span>
                <strong className="text-3xl">₹500</strong>
              </div>
            </div>
            <Alert
              className="mb-4"
              type="warning"
              showIcon
              message={t("Demo only — no real payment is taken")}
              description={t("Do not enter card details, UPI IDs, or banking credentials. The owner must still accept your request.")}
            />
            <Form
              form={bookingForm}
              layout="vertical"
              onFinish={requestBooking}
              initialValues={{ paymentMethod: "upi", shareLocation: false }}
            >
              <Form.Item name="paymentMethod" label={t("Choose a demo payment method")} rules={[{ required: true }]}>
                <Radio.Group className="flex w-full flex-col gap-2">
                  <Radio value="upi"><QrcodeOutlined /> {t("UPI (simulated)")}</Radio>
                  <Radio value="card"><CreditCardOutlined /> {t("Card (simulated)")}</Radio>
                  <Radio value="net_banking"><BankOutlined /> {t("Net banking (simulated)")}</Radio>
                </Radio.Group>
              </Form.Item>
              <Form.Item name="message" label={t("Message to owner")}>
                <Input.TextArea rows={2} maxLength={1000} showCount placeholder={t("Tell the owner when you would like to move in.")} />
              </Form.Item>
              <Form.Item name="shareLocation" valuePropName="checked">
                <Checkbox>{t("Include my one-time approximate GPS pin in WhatsApp (optional)")}</Checkbox>
              </Form.Item>
              <Button type="primary" htmlType="submit" block loading={bookingSubmitting}>
                {t("Simulate success & send booking request")}
              </Button>
            </Form>
            <p className="mb-0 mt-3 text-center text-xs text-slate-500">
              {t("No payment provider is connected. This is a test-only visual simulation. WhatsApp opens a draft that you must review and send.")}
            </p>
          </>
        )}
      </Modal>
      <Modal
        title={t("Request a room visit")}
        open={visitOpen}
        onCancel={() => setVisitOpen(false)}
        footer={null}
        destroyOnHidden
        width={480}
      >
        <p className="mb-4 text-slate-600">
          {t("Choose a time that works for you. The owner must confirm it in their dashboard.")}
        </p>
        <Form
          form={visitForm}
          layout="vertical"
          onFinish={requestVisit}
          initialValues={{ scheduledAt: undefined }}
        >
          <Form.Item
            name="scheduledAt"
            label={t("Preferred date and time")}
            rules={[{ required: true, message: t("Choose a date and time for your visit") }]}
          >
            <DatePicker
              className="w-full"
              showTime={{ format: "HH:mm", minuteStep: 30 }}
              format="DD MMM YYYY, HH:mm"
              disabledDate={(date) => date && date.endOf("day").isBefore(new Date())}
              disabledTime={(date) => {
                const now = new Date();
                if (!date || !date.isSame(now, "day")) return {};
                return {
                  disabledHours: () => Array.from({ length: now.getHours() }, (_, hour) => hour),
                  disabledMinutes: (hour) => hour === now.getHours()
                    ? Array.from({ length: now.getMinutes() + 1 }, (_, minute) => minute)
                    : [],
                };
              }}
            />
          </Form.Item>
          <Form.Item name="message" label={t("Message to owner")}>
            <Input.TextArea rows={3} maxLength={500} showCount placeholder={t("Add any details for the owner (optional)")} />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={visitSubmitting}>
            {t("Send visit request")}
          </Button>
        </Form>
      </Modal>
    </div>
  );
};

export default PropertyDetail;
