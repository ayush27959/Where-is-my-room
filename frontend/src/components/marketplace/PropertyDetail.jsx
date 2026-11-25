import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Modal,
  Rate,
  Spin,
  Tag,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  CompassOutlined,
  EnvironmentOutlined,
  HeartFilled,
  HeartOutlined,
  PhoneOutlined,
  WhatsAppOutlined,
} from "@ant-design/icons";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import http, { resolveMediaUrl } from "../../utils/http";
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
  if (digits.length >= 11 && digits.length <= 15 && !digits.startsWith("0")) {
    return digits;
  }
  return "";
};

const getApproximateLocation = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          latitude: Number(coords.latitude.toFixed(3)),
          longitude: Number(coords.longitude.toFixed(3)),
        }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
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
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const user = readUser();
  const requesterName = user?.fullname || "A renter";
  const isAuthenticated = Boolean(user?.id);

  useEffect(() => {
    if (isAuthenticated) return;
    navigate("/login", {
      replace: true,
      state: { from: `/properties/${id}?book=1` },
    });
  }, [id, isAuthenticated, navigate]);

  const loadProperty = useCallback(
    async ({ quiet = false } = {}) => {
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
          message.error(
            error.response?.data?.message || "Could not load this listing"
          );
        } else {
          console.error("Listing availability refresh failed:", error);
        }
      } finally {
        if (currentRequest === propertyRequestId.current && !quiet) {
          propertyLoading.current = false;
          setLoading(false);
        }
      }
    },
    [id]
  );

  const loadReviews = useCallback(async () => {
    try {
      const { data } = await http.get(`/api/reviews/${id}`);
      setReviews(data.data);
      setReviewSummary({ average: data.average, total: data.total });
    } catch (error) {
      message.error(
        error.response?.data?.message || "Unable to load reviews"
      );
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
    const query = new URLSearchParams(location.search);
    const intent = query.has("book") ? "book" : query.has("visit") ? "visit" : "";
    if (!intent || !property) return;

    if (!isAuthenticated) {
      navigate("/login", {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }

    if (intent === "book") setBookingOpen(true);
    else setVisitOpen(true);

    query.delete(intent);
    const search = query.toString();
    navigate(`${location.pathname}${search ? `?${search}` : ""}`, {
      replace: true,
    });
  }, [
    isAuthenticated,
    location.pathname,
    location.search,
    navigate,
    property,
  ]);

  useEffect(() => {
    if (!isAuthenticated) return;
    http
      .get("/api/user/favorites")
      .then(({ data }) => setSaved(data.some((item) => item._id === id)))
      .catch((error) => {
        if (error.response?.status === 401) {
          sessionStorage.removeItem("userInfo");
          navigate("/login", {
            replace: true,
            state: { from: `/properties/${id}?book=1` },
          });
          return;
        }
        message.error(
          error.response?.data?.message || "Unable to load saved places"
        );
      });
  }, [id, isAuthenticated, navigate]);

  const toggleSaved = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    try {
      setSaving(true);
      const { data } = await http.put(`/api/user/favorites/${id}`);
      setSaved(data.isFavorite);
      message.success(
        data.isFavorite ? "Saved to your shortlist" : "Removed from saved places"
      );
    } catch (error) {
      if (error.response?.status === 401) {
        sessionStorage.removeItem("userInfo");
        navigate("/login", {
          replace: true,
          state: { from: `/properties/${id}?book=1` },
        });
        return;
      }
      message.error(
        error.response?.data?.message || "Unable to update saved places"
      );
    } finally {
      setSaving(false);
    }
  };

  const startBooking = () => {
    if (!isAuthenticated) {
      navigate("/login", {
        state: { from: `/properties/${id}?book=1` },
      });
      return;
    }
    setBookingOpen(true);
  };

  const startVisit = () => {
    if (!isAuthenticated) {
      navigate("/login", {
        state: { from: `/properties/${id}?visit=1` },
      });
      return;
    }
    setVisitOpen(true);
  };

  const sendInquiry = async (values) => {
    if (!user) {
      navigate("/login");
      return;
    }
    const whatsappNumber = normalizeWhatsAppNumber(property.contactPhone);

    try {
      setSubmitting(true);
      const location = values.shareLocation
        ? await getApproximateLocation()
        : null;
      if (values.shareLocation && !location) {
        message.warning(
          "Location permission was unavailable; your enquiry will be sent without a location pin."
        );
      }
      let requester = user;
      if (!requester.mobile) {
        try {
          requester = (await http.get("/api/user/profile")).data;
        } catch (profileError) {
          console.error(
            "Renter profile could not be loaded for WhatsApp contact:",
            profileError
          );
        }
      }
      await http.post("/api/inquiries", {
        propertyId: id,
        message: values.message,
      });
      setInquirySent(true);
      const text = [
        "Hello, I sent an enquiry through Where Is My Room.",
        `Room: ${property.title} — ${property.locality}, ${property.city}`,
        `My name: ${requester.fullname || requesterName}`,
        requester.mobile ? `My phone: ${requester.mobile}` : "",
        requester.email ? `My email: ${requester.email}` : "",
        `Enquiry: ${values.message.trim()}`,
        location
          ? `My one-time approximate location: https://maps.google.com/?q=${location.latitude},${location.longitude}`
          : "",
        `Listing: ${window.location.origin}/properties/${id}`,
      ]
        .filter(Boolean)
        .join("\n");
      const whatsappUrl = whatsappNumber
        ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`
        : "";
      setInquiryWhatsAppUrl(whatsappUrl);
      if (!whatsappNumber) {
        message.warning(
          "Enquiry saved in the app, but this listing has no valid WhatsApp contact number."
        );
      } else {
        message.success(
          "Enquiry saved in the app. Tap “Open WhatsApp” and press Send to message the owner."
        );
      }
      form.resetFields();
    } catch (error) {
      message.error(
        error.response?.data?.message || "Could not send your enquiry"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const requestBooking = async ({
    message: bookingMessage = "",
    shareLocation = false,
  } = {}) => {
    if (!user) {
      navigate("/login");
      return;
    }
    const whatsappNumber = normalizeWhatsAppNumber(property.contactPhone);

    try {
      setBookingSubmitting(true);
      let requester = user;
      if (!requester.mobile) {
        try {
          requester = (await http.get("/api/user/profile")).data;
        } catch (profileError) {
          console.error(
            "Renter profile could not be loaded for WhatsApp contact:",
            profileError
          );
        }
      }
      const { data: booking } = await http.post("/api/bookings", {
        propertyId: id,
        message: bookingMessage.trim(),
      });
      setBookingSent(true);
      setBookingReceipt(booking);
      const locationPin = shareLocation ? await getApproximateLocation() : null;
      if (shareLocation && !locationPin) {
        message.warning(
          "Booking request sent. Location was unavailable and was not added to the WhatsApp draft."
        );
      }
      const text = [
        "Hello, I sent a room booking request through Where Is My Room.",
        `Room: ${property.title} — ${property.locality}, ${property.city}`,
        `My name: ${requester.fullname || requesterName}`,
        requester.mobile ? `My phone: ${requester.mobile}` : "",
        requester.email ? `My email: ${requester.email}` : "",
        bookingMessage.trim() ? `Message: ${bookingMessage.trim()}` : "",
        locationPin
          ? `My one-time approximate location: https://maps.google.com/?q=${locationPin.latitude},${locationPin.longitude}`
          : "",
        `Listing: ${window.location.origin}/properties/${id}`,
      ]
        .filter(Boolean)
        .join("\n");
      const whatsappUrl = whatsappNumber
        ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`
        : "";
      setBookingWhatsAppUrl(whatsappUrl);
      if (!whatsappNumber) {
        message.warning(
          "Booking request saved. This listing has no valid WhatsApp contact number."
        );
      } else {
        message.success(
          "Request saved. Tap “Open WhatsApp” and press Send to message the owner."
        );
      }
      bookingForm.resetFields();
    } catch (error) {
      if (error.response?.status === 401) {
        sessionStorage.removeItem("userInfo");
        navigate("/login", {
          replace: true,
          state: { from: `/properties/${id}?book=1` },
        });
        return;
      }
      message.error(
        error.code === "ERR_NETWORK"
          ? t("Booking service is unavailable. Check your connection and try again.")
          : error.response?.data?.message || t("Could not send your booking request")
      );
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
      message.success(
        "Visit request sent. The owner will confirm or decline it."
      );
    } catch (error) {
      message.error(
        error.response?.data?.message || "Could not send your visit request"
      );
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
      message.error(
        error.response?.data?.message || "Unable to submit your review"
      );
    } finally {
      setReviewLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50/80">
        <Spin size="large" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-slate-50/80 px-4 py-10">
        <div className="mx-auto max-w-xl space-y-4">
          <Alert
            className="!rounded-2xl"
            type="warning"
            message={t("This place is no longer available")}
            showIcon
          />
          <Link to="/">
            <Button
              type="primary"
              icon={<ArrowLeftOutlined />}
              className="!h-10 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !font-medium"
            >
              {t("Back to search")}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const propertyDestination = [
    property.address,
    property.locality,
    property.city,
    property.state,
    property.postalCode,
  ]
    .filter(Boolean)
    .join(", ");
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    propertyDestination
  )}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    propertyDestination
  )}&travelmode=driving`;

  return (
    <div className="min-h-screen bg-slate-50/80 flex flex-col">
      {/* Sticky Frosted Header */}
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-8 lg:px-12">
        <Link
          to="/"
          className="group flex items-center gap-2.5 no-underline focus:outline-none"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-teal-800 text-sm font-extrabold text-white shadow-sm shadow-teal-700/20 transition-transform duration-200 group-hover:scale-105">
            W
          </span>
          <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            Where<span className="text-teal-700"> Is My Room</span>
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSelector />
          <Link to="/">
            <Button
              icon={<ArrowLeftOutlined className="text-teal-700" />}
              className="!h-9 !rounded-xl !border-slate-200 !bg-white hover:!border-teal-600 hover:!bg-teal-50/50 hover:!text-teal-800 !px-3 sm:!px-4 !text-xs sm:!text-sm !font-medium !text-slate-700"
            >
              <span className="hidden sm:inline">{t("Back to search")}</span>
              <span className="sm:hidden">{t("Search")}</span>
            </Button>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-8 sm:py-8 lg:px-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
          {/* Left Column: Property Details & Reviews */}
          <div className="space-y-6 lg:col-span-8">
            {/* Hero Image */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs sm:rounded-3xl">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 sm:aspect-[16/9]">
                <img
                  className="h-full w-full object-cover"
                  src={
                    resolveMediaUrl(property.images?.[0]) ||
                    "/room-placeholder.svg"
                  }
                  alt={property.title}
                  onError={(event) => {
                    event.currentTarget.src = "/room-placeholder.svg";
                  }}
                />
              </div>

              {/* Title, Location & Rent Summary */}
              <div className="p-4 sm:p-6 md:p-7">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2.5 flex flex-wrap items-center gap-2">
                      <Tag
                        color="cyan"
                        className="!m-0 !rounded-lg !px-2.5 !py-0.5 !text-xs !font-semibold"
                      >
                        {t(property.propertyType)}
                      </Tag>
                      {property.status && (
                        <Tag
                          color={
                            property.status === "Available" ? "success" : "default"
                          }
                          className="!m-0 !rounded-lg !px-2.5 !py-0.5 !text-xs !font-medium"
                        >
                          {t(property.status)}
                        </Tag>
                      )}
                    </div>

                    <h1 className="text-xl font-bold leading-snug tracking-tight text-slate-900 sm:text-2xl md:text-3xl">
                      {property.title}
                    </h1>

                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline sm:text-sm"
                    >
                      <EnvironmentOutlined className="shrink-0" />
                      <span>
                        {property.locality}, {property.city} ·{" "}
                        {t("View on map")}
                      </span>
                    </a>
                  </div>

                  {/* Mobile / Tablet Rent Callout */}
                  <div className="flex items-baseline justify-between rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3 sm:block sm:border-0 sm:bg-transparent sm:p-0 sm:text-right">
                    <span className="text-xs font-medium text-slate-500 sm:block">
                      {t("per month")}
                    </span>
                    <strong className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                      ₹{Number(property.monthlyRent).toLocaleString("en-IN")}
                    </strong>
                  </div>
                </div>

                {/* Directions CTA */}
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <Button
                    icon={<CompassOutlined className="text-teal-700" />}
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="!h-9 !rounded-xl !border-slate-200 !font-medium hover:!border-teal-600 hover:!text-teal-800"
                  >
                    {t("Get directions")}
                  </Button>
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    {t(
                      "Google Maps opens with this place as your destination. Choose your starting point there if asked."
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* About This Place */}
            <Card
              title={
                <span className="text-base font-bold text-slate-900 sm:text-lg">
                  {t("About this place")}
                </span>
              }
              className="!rounded-2xl !border-slate-200/80 !shadow-2xs sm:!rounded-3xl"
            >
              <p className="text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                {property.description}
              </p>

              <Descriptions
                column={{ xs: 1, sm: 2 }}
                size="small"
                className="mt-5 [&_.ant-descriptions-item-label]:!text-slate-500 [&_.ant-descriptions-item-content]:!font-medium [&_.ant-descriptions-item-content]:!text-slate-800"
              >
                <Descriptions.Item label={t("Property type")}>
                  {t(property.propertyType)}
                </Descriptions.Item>
                <Descriptions.Item label={t("Furnishing")}>
                  {t(property.furnishing)}
                </Descriptions.Item>
                <Descriptions.Item label={t("Bedrooms")}>
                  {property.bedrooms}
                </Descriptions.Item>
                <Descriptions.Item label={t("Security deposit")}>
                  ₹{Number(property.securityDeposit || 0).toLocaleString("en-IN")}
                </Descriptions.Item>
                {property.availableFrom && (
                  <Descriptions.Item label={t("Available from")}>
                    {new Date(property.availableFrom).toLocaleDateString()}
                  </Descriptions.Item>
                )}
                {property.address && (
                  <Descriptions.Item label={t("Address")}>
                    {property.address}
                  </Descriptions.Item>
                )}
              </Descriptions>

              {property.amenities?.length > 0 && (
                <div className="mt-6 border-t border-slate-100 pt-5">
                  <h3 className="mb-3 text-sm font-bold text-slate-900 sm:text-base">
                    {t("What this place offers")}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {property.amenities.map((item) => (
                      <Tag
                        key={item}
                        className="!m-0 !rounded-xl !border-slate-200 !bg-slate-50 !px-3 !py-1 !text-xs !font-medium !text-slate-700"
                      >
                        {item}
                      </Tag>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Reviews Section */}
            <Card
              title={
                <span className="text-base font-bold text-slate-900 sm:text-lg">
                  {t("Reviews")} ({reviewSummary.total})
                </span>
              }
              extra={
                reviewSummary.total > 0 ? (
                  <span className="flex items-center gap-1.5 text-xs sm:text-sm">
                    <Rate
                      disabled
                      value={reviewSummary.average}
                      allowHalf
                      className="!text-xs sm:!text-sm"
                    />
                    <strong className="font-bold text-slate-900">
                      {reviewSummary.average}
                    </strong>
                  </span>
                ) : null
              }
              className="!rounded-2xl !border-slate-200/80 !shadow-2xs sm:!rounded-3xl"
            >
              {reviews.length ? (
                <div className="divide-y divide-slate-100">
                  {reviews.map((review) => (
                    <div key={review._id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm font-semibold text-slate-900">
                          {review.reviewerId?.fullname || t("Renter")}
                        </strong>
                        <div className="flex items-center gap-2">
                          <Rate
                            disabled
                            value={review.rating}
                            className="!text-xs"
                          />
                          {review.verifiedStay && (
                            <Tag color="success" className="!m-0 !rounded-md">
                              {t("Verified enquiry")}
                            </Tag>
                          )}
                        </div>
                      </div>
                      <p className="mt-2 mb-0 text-xs leading-relaxed text-slate-600 sm:text-sm">
                        {review.comment}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mb-0 text-xs text-slate-500 sm:text-sm">
                  {t("No reviews yet.")}
                </p>
              )}

              {user?.role === "tenant" || user?.role === "user" ? (
                <Form
                  form={reviewForm}
                  layout="vertical"
                  onFinish={sendReview}
                  requiredMark={false}
                  className="mt-6 border-t border-slate-100 pt-5"
                >
                  <h3 className="mb-3 text-sm font-bold text-slate-900 sm:text-base">
                    {t("Stayed here? Share a review")}
                  </h3>
                  <Form.Item
                    name="rating"
                    label={
                      <span className="text-sm font-medium text-slate-700">
                        {t("Your rating")}
                      </span>
                    }
                    rules={[{ required: true }]}
                    className="!mb-3"
                  >
                    <Rate />
                  </Form.Item>
                  <Form.Item
                    name="comment"
                    label={
                      <span className="text-sm font-medium text-slate-700">
                        {t("Your experience")}
                      </span>
                    }
                    rules={[{ required: true, max: 1000 }]}
                    className="!mb-4"
                  >
                    <Input.TextArea
                      rows={3}
                      maxLength={1000}
                      showCount
                      placeholder={t("What should future renters know?")}
                      className="!rounded-xl !text-base sm:!text-sm"
                    />
                  </Form.Item>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={reviewLoading}
                    className="!h-10 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !px-5 !font-semibold"
                  >
                    {t("Submit review")}
                  </Button>
                </Form>
              ) : null}
            </Card>
          </div>

          {/* Right Column: Sticky Contact, Booking & Visit Card */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20">
            <Card className="!rounded-2xl !border-slate-200/80 !shadow-md !shadow-slate-900/5 sm:!rounded-3xl">
              <div className="border-b border-slate-100 pb-4">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {t("Monthly rent")}
                </span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    ₹{Number(property.monthlyRent).toLocaleString("en-IN")}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {t(" / month")}
                  </span>
                </div>

                {property.contactPhone && (
                  <a
                    className="mt-3 inline-flex items-center gap-2 rounded-xl bg-teal-50/80 px-3 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100/80 sm:text-sm"
                    href={`tel:${property.contactPhone}`}
                  >
                    <PhoneOutlined />
                    <span>
                      {t("Call owner")}: {property.contactPhone}
                    </span>
                  </a>
                )}
              </div>

              <div className="mt-4">
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  {t("Interested in this place?")}
                </h2>
                <p className="mt-1 mb-4 text-xs leading-relaxed text-slate-500 sm:text-sm">
                  {t(
                    "Send a note to the owner to ask a question or arrange a visit."
                  )}
                </p>

                {inquirySent && (
                  <Alert
                    className="!mb-4 !rounded-xl !text-xs sm:!text-sm"
                    type="success"
                    showIcon
                    message={t("Enquiry delivered")}
                    description={
                      <div>
                        <span>
                          {t(
                            "Your message is in the owner’s dashboard. Track replies in"
                          )}{" "}
                          <Link
                            to="/app"
                            className="font-semibold text-teal-700 underline"
                          >
                            {t("your dashboard")}
                          </Link>
                          .
                        </span>
                        {inquiryWhatsAppUrl && (
                          <div className="mt-3">
                            <Button
                              type="primary"
                              icon={<WhatsAppOutlined />}
                              href={inquiryWhatsAppUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="!h-9 !rounded-xl !border-none !bg-emerald-600 hover:!bg-emerald-700 !font-medium"
                            >
                              {t("Open WhatsApp")}
                            </Button>
                            <p className="mb-0 mt-2 text-xs text-slate-600">
                              {t(
                                "Review the draft in WhatsApp and press Send. The app cannot send it for you."
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                    }
                  />
                )}

                {bookingSent && (
                  <Alert
                    className="!mb-4 !rounded-xl !text-xs sm:!text-sm"
                    type="success"
                    showIcon
                    message="Booking request sent"
                    description={
                      <div>
                        <p className="mb-0">
                          Your request is with the owner. No payment is needed
                          to send it.
                        </p>
                        {bookingWhatsAppUrl && (
                          <div className="mt-3">
                            <Button
                              type="primary"
                              icon={<WhatsAppOutlined />}
                              href={bookingWhatsAppUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="!h-9 !rounded-xl !border-none !bg-emerald-600 hover:!bg-emerald-700 !font-medium"
                            >
                              Open WhatsApp
                            </Button>
                            <p className="mb-0 mt-2 text-xs text-slate-600">
                              Review the draft in WhatsApp and press Send.
                            </p>
                          </div>
                        )}
                      </div>
                    }
                  />
                )}

                {user ? (
                  <Form
                    form={form}
                    layout="vertical"
                    onFinish={sendInquiry}
                    initialValues={{ shareLocation: false }}
                    requiredMark={false}
                  >
                    <Form.Item
                      name="message"
                      rules={[
                        {
                          required: true,
                          message: t("Write a short message to the owner"),
                        },
                      ]}
                      className="!mb-3"
                    >
                      <Input.TextArea
                        rows={3}
                        maxLength={1200}
                        showCount
                        placeholder={t(
                          "Hi, is this place still available? I would like to arrange a visit."
                        )}
                        className="!rounded-xl !text-base sm:!text-sm"
                      />
                    </Form.Item>

                    <Form.Item
                      name="shareLocation"
                      valuePropName="checked"
                      className="!mb-3"
                    >
                      <Checkbox className="!text-xs !text-slate-600">
                        {t(
                          "Include my one-time approximate GPS pin in WhatsApp (optional)"
                        )}
                      </Checkbox>
                    </Form.Item>

                    <p className="mb-3.5 text-[11px] leading-relaxed text-slate-400 sm:text-xs">
                      {t(
                        "Your enquiry is saved to the owner’s app inbox. WhatsApp opens a draft for you to review and send; a phone number cannot reveal or track someone’s location."
                      )}
                    </p>

                    <Button
                      type="primary"
                      htmlType="submit"
                      loading={submitting}
                      block
                      className="!h-11 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !text-sm !font-semibold !shadow-sm !shadow-teal-700/20"
                    >
                      {t("Send enquiry in app + WhatsApp")}
                    </Button>
                  </Form>
                ) : (
                  <Link to="/login" className="block">
                    <Button
                      type="primary"
                      block
                      className="!h-11 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !text-sm !font-semibold"
                    >
                      {t("Sign in to contact owner")}
                    </Button>
                  </Link>
                )}

                {["tenant", "user"].includes(user?.role) || !user ? (
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                    <Button
                      type="primary"
                      block
                      disabled={bookingSent}
                      onClick={startBooking}
                      className="!h-10 !rounded-xl !border-none !bg-slate-900 hover:!bg-slate-800 !text-xs sm:!text-sm !font-semibold"
                    >
                      {t(bookingSent ? "Booking request sent" : "Book this room")}
                    </Button>

                    <Button
                      block
                      icon={<CalendarOutlined />}
                      disabled={visitSent}
                      onClick={startVisit}
                      className="!h-10 !rounded-xl !border-slate-200 !text-xs sm:!text-sm !font-medium hover:!border-teal-600 hover:!text-teal-800"
                    >
                      {t(visitSent ? "Visit request sent" : "Request a room visit")}
                    </Button>
                  </div>
                ) : null}

                {user?.role === "owner" && (
                  <Alert
                    className="!mt-3 !rounded-xl !text-xs"
                    type="info"
                    showIcon
                    message={t("Owner accounts cannot book listings.")}
                  />
                )}

                <Button
                  block
                  loading={saving}
                  onClick={toggleSaved}
                  icon={
                    saved ? (
                      <HeartFilled className="text-rose-500" />
                    ) : (
                      <HeartOutlined />
                    )
                  }
                  className="!mt-3 !h-10 !rounded-xl !border-slate-200 !text-xs sm:!text-sm !font-medium hover:!border-rose-300"
                >
                  {t(saved ? "Remove from saved places" : "Save for later")}
                </Button>
              </div>
            </Card>
          </aside>
        </div>
      </main>

      <Modal
        title={bookingReceipt ? "Booking request sent" : "Request to book"}
        open={bookingOpen}
        onCancel={() => setBookingOpen(false)}
        footer={null}
        destroyOnHidden
        width={480}
      >
        {bookingReceipt ? (
          <div className="text-center">
            <CheckCircleFilled className="mb-3 text-5xl text-emerald-500" />
            <h2 className="mb-1 mt-3 text-xl font-bold text-slate-900 sm:text-2xl">
              {t("Request sent")}
            </h2>
            <p className="text-xs text-slate-500 sm:text-sm">
              {t("Your booking request is now waiting for the owner.")}
            </p>
            <div className="my-5 divide-y divide-slate-200/70 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left text-xs sm:text-sm">
              <div className="flex justify-between py-2">
                <span className="text-slate-500">{t("Request reference")}</span>
                <strong className="text-slate-900">
                  …{bookingReceipt._id?.slice(-8)}
                </strong>
              </div>
              <div className="flex justify-between py-2 last:pb-0">
                <span className="text-slate-500">{t("Owner response")}</span>
                <strong className="text-slate-900">{t("Pending")}</strong>
              </div>
            </div>
            <Alert
              className="!mb-4 !rounded-xl !text-left !text-xs"
              type="info"
              showIcon
              message={t("No payment is needed to send a request")}
              description={t("The owner will contact you to confirm availability and next steps.")}
            />
            {bookingWhatsAppUrl && (
              <a
                className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
                href={bookingWhatsAppUrl}
                target="_blank"
                rel="noreferrer"
              >
                <WhatsAppOutlined /> {t("Send request details to owner")}
              </a>
            )}
            <Button
              type="primary"
              block
              onClick={() => setBookingOpen(false)}
              className="!h-10 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !font-semibold"
            >
              {t("Done")}
            </Button>
          </div>
        ) : (
          <>
            <Form
              form={bookingForm}
              layout="vertical"
              onFinish={requestBooking}
              initialValues={{ shareLocation: false }}
              requiredMark={false}
            >
              <Form.Item
                name="message"
                label={
                  <span className="text-sm font-medium text-slate-700">
                    {t("Message to owner (optional)")}
                  </span>
                }
              >
                <Input.TextArea
                  rows={2}
                  maxLength={1000}
                  showCount
                  placeholder={t(
                    "Add your preferred move-in date or a question (optional)."
                  )}
                  className="!rounded-xl !text-base sm:!text-sm"
                />
              </Form.Item>

              <Form.Item
                name="shareLocation"
                valuePropName="checked"
                className="!mb-4"
              >
                <Checkbox className="!text-xs !text-slate-600">
                  {t(
                    "Include my one-time approximate GPS pin in WhatsApp (optional)"
                  )}
                </Checkbox>
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                block
                loading={bookingSubmitting}
                className="!h-11 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !text-sm !font-semibold"
              >
                {t("Send booking request")}
              </Button>
            </Form>

            <p className="mb-0 mt-3 text-center text-[11px] leading-relaxed text-slate-400 sm:text-xs">
              {t("No payment is taken now. You can message the owner on WhatsApp after sending the request.")}
            </p>
          </>
        )}
      </Modal>

      {/* Visit Request Modal */}
      <Modal
        title={t("Request a room visit")}
        open={visitOpen}
        onCancel={() => setVisitOpen(false)}
        footer={null}
        destroyOnHidden
        width={480}
      >
        <p className="mb-4 text-xs leading-relaxed text-slate-600 sm:text-sm">
          {t(
            "Choose a time that works for you. The owner must confirm it in their dashboard."
          )}
        </p>

        <Form
          form={visitForm}
          layout="vertical"
          onFinish={requestVisit}
          initialValues={{ scheduledAt: undefined }}
          requiredMark={false}
        >
          <Form.Item
            name="scheduledAt"
            label={
              <span className="text-sm font-medium text-slate-700">
                {t("Preferred date and time")}
              </span>
            }
            rules={[
              {
                required: true,
                message: t("Choose a date and time for your visit"),
              },
            ]}
          >
            <DatePicker
              className="!h-11 !w-full !rounded-xl"
              showTime={{ format: "HH:mm", minuteStep: 30 }}
              format="DD MMM YYYY, HH:mm"
              disabledDate={(date) =>
                date && date.endOf("day").isBefore(new Date())
              }
              disabledTime={(date) => {
                const now = new Date();
                if (!date || !date.isSame(now, "day")) return {};
                return {
                  disabledHours: () =>
                    Array.from({ length: now.getHours() }, (_, hour) => hour),
                  disabledMinutes: (hour) =>
                    hour === now.getHours()
                      ? Array.from(
                          { length: now.getMinutes() + 1 },
                          (_, minute) => minute
                        )
                      : [],
                };
              }}
            />
          </Form.Item>

          <Form.Item
            name="message"
            label={
              <span className="text-sm font-medium text-slate-700">
                {t("Message to owner")}
              </span>
            }
            className="!mb-5"
          >
            <Input.TextArea
              rows={3}
              maxLength={500}
              showCount
              placeholder={t("Add any details for the owner (optional)")}
              className="!rounded-xl !text-base sm:!text-sm"
            />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={visitSubmitting}
            className="!h-11 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !text-sm !font-semibold"
          >
            {t("Send visit request")}
          </Button>
        </Form>
      </Modal>
    </div>
  );
};

export default PropertyDetail;