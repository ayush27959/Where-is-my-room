import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Checkbox, DatePicker, Form, Input, InputNumber, Modal, Progress, Select, Tag, Upload, message } from "antd";
import {
  AimOutlined,
  BellOutlined,
  CheckCircleFilled,
  CameraOutlined,
  DeleteOutlined,
  EditOutlined,
  EnvironmentOutlined,
  IdcardOutlined,
  MailOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  UserOutlined,
} from "@ant-design/icons";
import "./UserDashboard.css";
import ListingCard from "./ListingCard";
import SupportReportForm from "./SupportReportForm";
import http, { resolveMediaUrl } from "../../utils/http";
import { useLocation, useNavigate } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContextCore";

const { TextArea } = Input;
const userFromSession = () => {
  try {
    return JSON.parse(sessionStorage.getItem("userInfo") || "null");
  } catch {
    return null;
  }
};

const UserDashboard = () => {
  const user = userFromSession();
  const isOwner = user?.role === "owner";
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useLanguage();
  const ownerSection = pathname === "/app/account"
    ? "account"
    : pathname === "/app/support"
      ? "support"
      : "listings";
  const [properties, setProperties] = useState([]);
  const [savedPlaces, setSavedPlaces] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [bookingRequests, setBookingRequests] = useState([]);
  const [visitRequests, setVisitRequests] = useState([]);
  const [received, setReceived] = useState([]);
  const [receivedBookings, setReceivedBookings] = useState([]);
  const [receivedVisits, setReceivedVisits] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState(user);
  const [loading, setLoading] = useState(false);
  const [ownerProfileLoaded, setOwnerProfileLoaded] = useState(false);
  const [inboxRefreshing, setInboxRefreshing] = useState(false);
  const [inboxError, setInboxError] = useState("");
  const [locationCoordinates, setLocationCoordinates] = useState(null);
  const [pinLookupLoading, setPinLookupLoading] = useState(false);
  const [photoFiles, setPhotoFiles] = useState([]);
  const [photoAnalysisConsent, setPhotoAnalysisConsent] = useState(false);
  const [liveCameraOpen, setLiveCameraOpen] = useState(false);
  const [liveCameraReady, setLiveCameraReady] = useState(false);
  const [cameraConsent, setCameraConsent] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [profilePhotoUrl, setProfilePhotoUrl] = useState("");
  const [profilePhotoSaving, setProfilePhotoSaving] = useState(false);
  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const idUploadInputRef = useRef(null);
  const idCameraInputRef = useRef(null);
  const [idDocumentType, setIdDocumentType] = useState(null);
  const [idDocumentFile, setIdDocumentFile] = useState(null);
  const [idDocumentConsent, setIdDocumentConsent] = useState(false);
  const [idDocumentSaving, setIdDocumentSaving] = useState(false);
  const lastPhotoCheckAt = useRef(0);
  const [form] = Form.useForm();
  const [profileForm] = Form.useForm();

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      if (isOwner) {
        const results = await Promise.allSettled([
          http.get("/api/properties/mine"),
          http.get("/api/inquiries/received"),
          http.get("/api/bookings/received"),
          http.get("/api/visits/received"),
          http.get("/api/notifications"),
          http.get("/api/user/profile"),
        ]);
        const [listingResult, inquiryResult, bookingResult, visitResult, notificationResult, profileResult] = results;
        if (listingResult.status === "fulfilled") setProperties(listingResult.value.data);
        if (inquiryResult.status === "fulfilled") {
          setReceived(inquiryResult.value.data);
          setInboxError("");
        } else {
          const apiMessage = inquiryResult.reason.response?.data?.message;
          setInboxError(apiMessage || "Could not load enquiries. Check that you are signed in with the owner account that owns this listing.");
        }
        if (bookingResult.status === "fulfilled") setReceivedBookings(bookingResult.value.data);
        if (visitResult.status === "fulfilled") setReceivedVisits(visitResult.value.data);
        if (notificationResult.status === "fulfilled") {
          setNotifications(notificationResult.value.data.data);
          setUnreadNotifications(notificationResult.value.data.unread);
        }
        if (profileResult.status === "fulfilled") {
          setProfile(profileResult.value.data);
          sessionStorage.setItem("userInfo", JSON.stringify(profileResult.value.data));
        }
        if (results.some((result) => result.status === "rejected")) {
          message.error("Some dashboard information could not be loaded. Please refresh and check your connection.");
        }
      } else {
        const [savedResponse, inquiryResponse, bookingResponse, visitResponse, notificationResponse, profileResponse] = await Promise.all([
          http.get("/api/user/favorites"),
          http.get("/api/inquiries/mine"),
          http.get("/api/bookings/mine"),
          http.get("/api/visits/mine"),
          http.get("/api/notifications"),
          http.get("/api/user/profile"),
        ]);
        setSavedPlaces(savedResponse.data);
        setInquiries(inquiryResponse.data);
        setBookingRequests(bookingResponse.data);
        setVisitRequests(visitResponse.data);
        setNotifications(notificationResponse.data.data);
        setUnreadNotifications(notificationResponse.data.unread);
        setProfile(profileResponse.data);
        sessionStorage.setItem("userInfo", JSON.stringify(profileResponse.data));
      }
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to load your dashboard");
    } finally {
      if (isOwner) setOwnerProfileLoaded(true);
      setLoading(false);
    }
  }, [isOwner]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!isOwner || !profile?.profilePhotoAvailable) {
      setProfilePhotoUrl("");
      return undefined;
    }
    let objectUrl;
    let isCurrent = true;
    http.get("/api/user/profile/photo", { responseType: "blob" })
      .then(({ data }) => {
        if (!isCurrent) return;
        objectUrl = URL.createObjectURL(data);
        setProfilePhotoUrl(objectUrl);
      })
      .catch((error) => {
        console.error("Owner profile photo could not be loaded:", error);
        if (isCurrent) message.error(error.response?.data?.message || "Unable to load your profile photo");
      });
    return () => {
      isCurrent = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isOwner, profile?.profilePhotoAvailable]);

  useEffect(() => () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (!liveCameraOpen) {
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
      setLiveCameraReady(false);
      return undefined;
    }
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live camera capture requires a supported browser on HTTPS or localhost.");
      return undefined;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        cameraStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setLiveCameraReady(true);
        }
      })
      .catch((error) => {
        console.error("Owner live camera permission failed:", error);
        if (!cancelled) setCameraError("Allow camera access to take your live profile photo.");
      });
    return () => {
      cancelled = true;
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    };
  }, [liveCameraOpen]);

  const refreshOwnerInbox = useCallback(async ({ manual = false } = {}) => {
    if (!isOwner) return;
    if (manual) setInboxRefreshing(true);
    const [inquiryResult, bookingResult, visitResult, notificationResult] = await Promise.allSettled([
      http.get("/api/inquiries/received"),
      http.get("/api/bookings/received"),
      http.get("/api/visits/received"),
      http.get("/api/notifications"),
    ]);
    if (inquiryResult.status === "fulfilled") {
      setReceived(inquiryResult.value.data);
      setInboxError("");
    } else {
      const errorMessage = inquiryResult.reason.response?.data?.message
        || "Unable to load enquiries. Check your connection and sign-in.";
      setInboxError(errorMessage);
      if (manual) message.error(errorMessage);
    }
    if (bookingResult.status === "fulfilled") {
      setReceivedBookings(bookingResult.value.data);
    } else {
      console.error("Owner booking requests refresh failed:", bookingResult.reason);
      if (manual) {
        message.error(bookingResult.reason.response?.data?.message || "Unable to refresh booking requests");
      }
    }
    if (visitResult.status === "fulfilled") {
      setReceivedVisits(visitResult.value.data);
    } else {
      console.error("Owner visit requests refresh failed:", visitResult.reason);
      if (manual) {
        message.error(visitResult.reason.response?.data?.message || "Unable to refresh visit requests");
      }
    }
    if (notificationResult.status === "fulfilled") {
      setNotifications(notificationResult.value.data.data);
      setUnreadNotifications(notificationResult.value.data.unread);
    } else {
      console.error("Owner notifications refresh failed:", notificationResult.reason);
      if (manual) {
        message.error(notificationResult.reason.response?.data?.message || "Unable to refresh notifications");
      }
    }
    if (manual) {
      setInboxRefreshing(false);
      if (inquiryResult.status === "fulfilled" && bookingResult.status === "fulfilled" &&
        visitResult.status === "fulfilled" && notificationResult.status === "fulfilled") {
        message.success("Owner requests refreshed");
      }
    }
  }, [isOwner]);

  useEffect(() => {
    if (!isOwner) return undefined;

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refreshOwnerInbox();
    };
    const intervalId = window.setInterval(refreshOwnerInbox, 10000);
    window.addEventListener("focus", refreshOwnerInbox);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshOwnerInbox);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [isOwner, refreshOwnerInbox]);

  const uploadRoomPhoto = async ({ file, onSuccess, onError }) => {
    const waitTime = Math.max(0, 1100 - (Date.now() - lastPhotoCheckAt.current));
    if (waitTime) await new Promise((resolve) => window.setTimeout(resolve, waitTime));
    lastPhotoCheckAt.current = Date.now();
    const photoForm = new FormData();
    photoForm.append("consent", "true");
    photoForm.append("image", file);
    try {
      const { data } = await http.post("/api/properties/images", photoForm);
      onSuccess(data);
      message.success("Photo passed the AI check and uploaded");
    } catch (error) {
      onError(error);
      message.error(error.response?.data?.message || "Could not check and upload this photo");
    }
  };

  const removeUploadedPhoto = async (file) => {
    if (!file.response?.url) return true;
    try {
      await http.delete("/api/properties/images", { data: { url: file.response.url } });
      return true;
    } catch (error) {
      message.error(error.response?.data?.message || "Could not remove this uploaded photo");
      return false;
    }
  };

  const closeListingModal = async () => {
    if (photoFiles.some((file) => file.status === "uploading")) {
      message.info("Wait for the room photo check to finish before closing this form.");
      return;
    }
    const uploadedPhotos = photoFiles.map((file) => file.response?.url).filter(Boolean);
    setModalOpen(false);
    setPhotoFiles([]);
    setPhotoAnalysisConsent(false);
    const cleanupResults = await Promise.allSettled(uploadedPhotos.map((url) =>
      http.delete("/api/properties/images", { data: { url } })
    ));
    if (cleanupResults.some((result) => result.status === "rejected")) {
      console.error("Some temporary room photos could not be removed:", cleanupResults);
      message.warning("The listing form closed, but some unused uploaded photos could not be removed.");
    }
    if (pathname === "/app/add-room") navigate("/app", { replace: true });
  };

  const createListing = async (values) => {
    try {
      setLoading(true);
      await http.post("/api/properties", {
        ...values,
        availableFrom: values.availableFrom?.toISOString(),
        images: photoFiles
          .filter((file) => file.status === "done" && file.response?.url)
          .map((file) => file.response.url),
        location: locationCoordinates
          ? { type: "Point", coordinates: [locationCoordinates.longitude, locationCoordinates.latitude] }
          : undefined,
        amenities: values.amenities?.split(",").map((item) => item.trim()).filter(Boolean) || [],
      });
      message.success("Your listing is live in search");
      form.resetFields();
      setLocationCoordinates(null);
      setPhotoFiles([]);
      setPhotoAnalysisConsent(false);
      setModalOpen(false);
      if (pathname === "/app/add-room") navigate("/app", { replace: true });
      await loadDashboard();
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to publish your listing");
    } finally {
      setLoading(false);
    }
  };

  const lookupListingPin = async () => {
    const postalCode = form.getFieldValue("postalCode");
    if (!/^\d{6}$/.test(postalCode || "")) {
      message.warning("Enter a 6-digit PIN code first");
      return;
    }
    try {
      setPinLookupLoading(true);
      const { data } = await http.get(`/api/location/pincode/${postalCode}`);
      form.setFieldsValue({
        city: data.district,
        state: data.state,
        locality: data.postOffices[0]?.name || "",
      });
      setLocationCoordinates(null);
      message.success(data.source?.startsWith("offline")
        ? "Mathura PIN found from the offline sample directory. Please check the suggested locality."
        : "PIN code found. Please check the suggested locality.");
    } catch (error) {
      const lookupUnavailable = !error.response || error.response.status === 502;
      message.error(lookupUnavailable
        ? "PIN lookup is temporarily unavailable. Enter the city, state, and area manually."
        : error.response?.data?.message || "Could not find that PIN code");
    } finally {
      setPinLookupLoading(false);
    }
  };

  const captureListingLocation = () => {
    if (!navigator.geolocation) {
      message.error("Location is not available in this browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocationCoordinates({ latitude: coords.latitude, longitude: coords.longitude });
        message.success("Current location added to this listing");
      },
      (error) => {
        message.error(error.code === error.PERMISSION_DENIED
          ? "Allow location access in your browser to add GPS coordinates"
          : "Could not get your location. You can still list your place using its PIN code.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const removeListing = async (id) => {
    try {
      await http.delete(`/api/properties/${id}`);
      message.success("Listing removed");
      await loadDashboard();
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to remove listing");
    }
  };

  const updateInquiry = async (id, status) => {
    try {
      await http.patch(`/api/inquiries/${id}`, { status });
      message.success(`Enquiry marked ${status.toLowerCase()}`);
      await loadDashboard();
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to update enquiry");
    }
  };

  const updateBookingRequest = async (id, status) => {
    try {
      await http.patch(`/api/bookings/${id}`, { status });
      message.success(`Booking request ${status.toLowerCase()}`);
      await loadDashboard();
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to update booking request");
    }
  };

  const updateVisitRequest = async (id, status) => {
    try {
      await http.patch(`/api/visits/${id}`, { status });
      message.success(`Visit request ${status.toLowerCase()}`);
      await loadDashboard();
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to update visit request");
    }
  };

  const removeSaved = async (id) => {
    try {
      await http.put(`/api/user/favorites/${id}`);
      await loadDashboard();
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to remove saved place");
    }
  };

  const markNotificationsRead = async () => {
    try {
      await http.patch("/api/notifications/read-all");
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadNotifications(0);
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to update notifications");
    }
  };

  const openProfile = () => {
    profileForm.setFieldsValue({
      fullname: profile?.fullname,
      mobile: profile?.mobile,
      city: profile?.preferences?.city,
      maxRent: profile?.preferences?.maxRent,
    });
    setProfileOpen(true);
  };

  const updateProfile = async (values) => {
    try {
      const { data } = await http.put("/api/user/profile", {
        fullname: values.fullname,
        mobile: values.mobile,
        preferences: {
          city: values.city || "",
          maxRent: values.maxRent ?? null,
        },
      });
      setProfile((current) => ({ ...current, ...data }));
      sessionStorage.setItem("userInfo", JSON.stringify(data));
      message.success("Profile updated");
      setProfileOpen(false);
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to update profile");
    }
  };

  const requestOwnerVerification = async () => {
    try {
      const { data } = await http.post("/api/user/verification/request");
      setProfile((current) => ({ ...current, ownerVerificationStatus: data.ownerVerificationStatus }));
      message.success("Owner profile review requested");
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to request owner profile review");
    }
  };

  const setIdentityDocumentFile = (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      message.error("Choose a JPEG, PNG, or WebP image of your ID");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      message.error("ID images must be 8 MB or smaller");
      return;
    }
    setIdDocumentFile(file);
  };

  const submitOwnerIdentityDocument = async () => {
    if (!idDocumentType || !idDocumentFile || !idDocumentConsent) {
      message.warning("Choose an ID type and image, then confirm consent.");
      return;
    }
    const documentForm = new FormData();
    documentForm.append("documentType", idDocumentType);
    documentForm.append("consent", "true");
    documentForm.append("document", idDocumentFile);
    try {
      setIdDocumentSaving(true);
      const { data } = await http.post("/api/user/identity-document", documentForm);
      setProfile((current) => ({
        ...current,
        ownerIdentityDocumentType: data.documentType,
        ownerIdentityDocumentStatus: data.status,
        ownerIdentityDocumentUploadedAt: data.uploadedAt,
      }));
      setIdDocumentFile(null);
      setIdDocumentConsent(false);
      message.success(data.message);
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to submit your ID image");
    } finally {
      setIdDocumentSaving(false);
    }
  };

  const captureOwnerProfilePhoto = async () => {
    const video = videoRef.current;
    if (!video || !liveCameraReady || !cameraConsent || !video.videoWidth || !video.videoHeight) {
      message.warning("Allow camera access and confirm consent before taking your photo.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      message.error("This browser could not prepare the camera photo.");
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const photo = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!photo) {
      message.error("The camera photo could not be captured. Please try again.");
      return;
    }

    const photoForm = new FormData();
    photoForm.append("consent", "true");
    photoForm.append("photo", photo, "live-profile-photo.jpg");
    try {
      setProfilePhotoSaving(true);
      const { data } = await http.post("/api/user/profile/photo", photoForm);
      setProfile((current) => ({ ...current, profilePhotoAvailable: data.profilePhotoAvailable }));
      setLiveCameraOpen(false);
      setCameraConsent(false);
      message.success(data.message);
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to save your live profile photo");
    } finally {
      setProfilePhotoSaving(false);
    }
  };

  const ownerChecklist = [
    { label: "Name and mobile number", complete: Boolean(profile?.fullname?.trim() && profile?.mobile?.trim()) },
    { label: "Verified contact method", complete: profile?.phoneVerified === true || profile?.emailVerified === true },
    { label: "Live profile photo", complete: Boolean(profile?.profilePhotoAvailable) },
    {
      label: "Government ID submitted",
      complete: ["pending", "approved"].includes(profile?.ownerIdentityDocumentStatus),
    },
  ];
  const ownerCompletion = Math.round(
    ownerChecklist.filter((item) => item.complete).length / ownerChecklist.length * 100,
  );
  const ownerProfileReady = ownerChecklist.every((item) => item.complete);
  useEffect(() => {
    if (!isOwner || pathname !== "/app/add-room" || !ownerProfileLoaded) return;
    if (!ownerProfileReady) {
      message.info("Complete your owner account before adding a room.");
      navigate("/app/account", { replace: true });
      return;
    }
    setModalOpen(true);
  }, [isOwner, navigate, ownerProfileLoaded, ownerProfileReady, pathname]);

  const openListingEditor = () => {
    if (!ownerProfileReady) {
      message.error("Complete your owner account first: add your profile photo and submit a PAN, Aadhaar, or Voter ID before publishing a room.");
      return;
    }
    setModalOpen(true);
  };

  return (
    <main className="user-dashboard">
      <div className="dashboard-section-heading user-welcome">
        <div className="app-page-title">
          <h1>{t("Welcome,")} {profile?.fullname || (isOwner ? t("owner") : t("renter"))}</h1>
          <p>{isOwner
            ? ownerSection === "account"
              ? t("Manage your owner profile and account review.")
              : ownerSection === "support"
                ? t("Report safety concerns or contact the support team.")
                : t("Manage your listings and respond to people looking for a place.")
            : t("Keep your saved places and owner conversations together.")}</p>
        </div>
        <Button icon={<EditOutlined />} onClick={openProfile}>{t("Edit profile")}</Button>
      </div>

      {notifications.length > 0 && (
        <Card className="notifications-card">
          <div className="flex items-center justify-between gap-3">
            <h2><BellOutlined /> {t("Notifications")} {unreadNotifications > 0 && <Tag color="cyan">{unreadNotifications} {t("new")}</Tag>}</h2>
            {unreadNotifications > 0 && <Button type="link" onClick={markNotificationsRead}>{t("Mark all read")}</Button>}
          </div>
          {notifications.slice(0, 4).map((notification) => (
            <div key={notification._id} className={`notification-row ${notification.isRead ? "" : "notification-unread"}`}>
              <span>{notification.message}</span>
              <time>{new Date(notification.createdAt).toLocaleDateString()}</time>
            </div>
          ))}
        </Card>
      )}

      {isOwner ? (
        <>
          {ownerSection === "account" && <Card className="owner-account-card mb-5">
            <div className="owner-account-heading">
              <div>
                <span className="owner-account-eyebrow">{t("OWNER PROFILE")}</span>
                <h2>{t("Complete your account")}</h2>
                <p>{t("Finish these steps before publishing a room.")}</p>
              </div>
              <div className="owner-completion-badge">
                {profilePhotoUrl ? (
                  <img src={profilePhotoUrl} alt="Your profile" className="owner-avatar" />
                ) : (
                  <span className="owner-avatar owner-avatar-placeholder">
                    {profile?.fullname?.charAt(0)?.toUpperCase() || <UserOutlined />}
                  </span>
                )}
                <strong>{ownerCompletion}%</strong>
                <span>{t("complete")}</span>
              </div>
            </div>
            <Progress className="owner-progress" percent={ownerCompletion} showInfo={false} />
            <div className="owner-checklist">
              {ownerChecklist.map((item, index) => {
                const StepIcon = [UserOutlined, MailOutlined, CameraOutlined, IdcardOutlined][index];
                const action = index === 0
                  ? openProfile
                  : index === 2
                    ? () => {
                      setCameraError("");
                      setCameraConsent(false);
                      setLiveCameraOpen(true);
                    }
                    : null;
                return (
                  <div key={item.label} className={`owner-checklist-item ${item.complete ? "is-complete" : ""}`}>
                    <span className="owner-step-icon">{item.complete ? <CheckCircleFilled /> : <StepIcon />}</span>
                    <span className="owner-step-copy">
                      <strong>{t(item.label)}</strong>
                      <small>{t(item.complete ? "Done" : index === 3 ? "Required to list" : "Add your details")}</small>
                    </span>
                    {!item.complete && action && (
                      <Button type="link" size="small" onClick={action}>
                        {t(index === 0 ? "Edit" : "Add")}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
            {!ownerProfileReady && (
              <div className="owner-listing-notice">
                <span className="owner-notice-dot" />
                {t("Complete your profile to unlock room listings")}
              </div>
            )}
            <div className="owner-id-panel">
              <div className="owner-id-heading">
                <div className="owner-id-title">
                  <span className="owner-id-icon"><IdcardOutlined /></span>
                  <div>
                    <h3>{t("Government ID")}</h3>
                    <span>{t("Private · encrypted · admin review")}</span>
                  </div>
                </div>
                <Tag color={{
                  pending: "processing",
                  approved: "success",
                  rejected: "error",
                }[profile?.ownerIdentityDocumentStatus] || "default"}>
                  {{
                    pending: t("In review"),
                    approved: t("Reviewed"),
                    rejected: t("Resubmit"),
                    not_submitted: t("Not submitted"),
                  }[profile?.ownerIdentityDocumentStatus || "not_submitted"]}
                </Tag>
              </div>
              <Select
                className="owner-id-select mb-3 w-full"
                placeholder={t("Choose ID type")}
                value={idDocumentType}
                onChange={(value) => {
                  setIdDocumentType(value);
                  setIdDocumentFile(null);
                }}
                options={[
                  { value: "pan", label: t("PAN card") },
                  { value: "aadhaar", label: t("Aadhaar card") },
                  { value: "voter_id", label: t("Voter ID") },
                ]}
              />
              <input
                ref={idCameraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="hidden"
                onChange={(event) => {
                  setIdentityDocumentFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <input
                ref={idUploadInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => {
                  setIdentityDocumentFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <div className="mb-3 flex flex-wrap gap-2">
                <Button onClick={() => idCameraInputRef.current?.click()}>{t("Take ID photo")}</Button>
                <Button onClick={() => idUploadInputRef.current?.click()}>{t("Upload ID image")}</Button>
                {idDocumentFile && <span className="self-center text-sm">{idDocumentFile.name}</span>}
              </div>
              <Checkbox
                className="mb-3"
                checked={idDocumentConsent}
                onChange={(event) => setIdDocumentConsent(event.target.checked)}
              >
                {t("I agree to secure storage for admin review.")}
              </Checkbox>
              <Button
                type="primary"
                loading={idDocumentSaving}
                disabled={!idDocumentType || !idDocumentFile || !idDocumentConsent}
                onClick={submitOwnerIdentityDocument}
              >
                {t("Submit ID for admin review")}
              </Button>
              {profile?.ownerIdentityDocumentType && (
                <p className="mb-0 mt-3 text-xs text-slate-500">
                  {t("Current document")}: {t({
                    pan: "PAN card",
                    aadhaar: "Aadhaar card",
                    voter_id: "Voter ID",
                  }[profile.ownerIdentityDocumentType])}
                  {profile.ownerIdentityDocumentUploadedAt &&
                    ` · ${t("Submitted")} ${new Date(profile.ownerIdentityDocumentUploadedAt).toLocaleDateString()}`}
                </p>
              )}
            </div>
          </Card>}
          {ownerSection === "account" && <div className="owner-review-row mb-5">
            <div>
              <strong>{t("Owner profile review")}</strong>
              <span>
                {t(profile?.ownerVerificationStatus === "approved"
                  ? "Reviewed by an admin"
                  : profile?.ownerVerificationStatus === "pending"
                    ? "Your request is being reviewed"
                    : "Optional separate review")}
              </span>
            </div>
            <Tag color={{
              approved: "success",
              pending: "processing",
              rejected: "error",
            }[profile?.ownerVerificationStatus] || "default"}>
              {{
                approved: t("Reviewed"),
                pending: t("Pending"),
                rejected: t("Review needed"),
                not_requested: t("Not requested"),
              }[profile?.ownerVerificationStatus || "not_requested"]}
            </Tag>
            {profile?.ownerVerificationStatus !== "approved" && profile?.ownerVerificationStatus !== "pending" && (
              <Button size="small" onClick={requestOwnerVerification}>{t("Request review")}</Button>
            )}
          </div>}
          {ownerSection === "support" && <section className="owner-support-section">
            <SupportReportForm />
          </section>}
          {ownerSection === "listings" && <>
          <section className="dashboard-subsection owner-inbox-section">
            <div className="dashboard-section-heading">
              <div>
                <h2>
                  {t("Enquiries received")}
                  {received.some((item) => item.status === "New") && (
                    <Tag color="blue" className="ml-2">
                      {received.filter((item) => item.status === "New").length} {t("new")}
                    </Tag>
                  )}
                </h2>
                <p>{t("Messages from people interested in your rooms. This inbox refreshes automatically.")}</p>
              </div>
              <Button
                icon={<ReloadOutlined />}
                loading={inboxRefreshing}
                onClick={() => refreshOwnerInbox({ manual: true })}
              >
                {t("Refresh")}
              </Button>
            </div>
            {inboxError && (
              <Alert
                className="mb-4"
                type="error"
                showIcon
                message={t("Enquiries could not be loaded")}
                description={t(inboxError)}
                action={<Button size="small" onClick={() => refreshOwnerInbox({ manual: true })}>{t("Try again")}</Button>}
              />
            )}
            {received.length ? received.map((item) => (
              <Card key={item._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag color={item.status === "New" ? "blue" : "default"}>{item.status}</Tag>
                    <h3>{item.propertyId?.title || t("Your listing")}</h3>
                    <p className="mb-1 text-sm text-slate-500">
                      {t("From")} {item.requesterId?.fullname || t("A renter")}
                      {item.requesterId?.email ? ` · ${item.requesterId.email}` : ""}
                      {item.requesterId?.mobile ? ` · ${item.requesterId.mobile}` : ""}
                    </p>
                    <p className="mb-0 text-slate-700">{item.message}</p>
                    <time className="mt-2 block text-xs text-slate-400">
                      {t("Received")} {new Date(item.createdAt).toLocaleString()}
                    </time>
                  </div>
                  {item.status === "New" && (
                    <div className="flex gap-2">
                      <Button onClick={() => updateInquiry(item._id, "Declined")}>{t("Decline")}</Button>
                      <Button type="primary" onClick={() => updateInquiry(item._id, "Accepted")}>{t("Accept")}</Button>
                    </div>
                  )}
                </div>
              </Card>
            )) : (
              !inboxError && (
                <Card className="empty-dashboard">
                  <h3>{t("No enquiries yet")}</h3>
                  <p>{t("When a renter contacts one of your listings, their message will appear here.")}</p>
                </Card>
              )
            )}
          </section>

          <section className="dashboard-subsection">
            <div className="dashboard-section-heading">
              <div>
                <h2>{t("Room booking requests")}</h2>
                <p>{t("Room requests do not require payment. Accepting a request marks the listing as rented.")}</p>
              </div>
            </div>
            {receivedBookings.length ? receivedBookings.map((booking) => (
              <Card key={booking._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag color={booking.status === "Pending" ? "blue" : booking.status === "Accepted" ? "success" : "default"}>
                      {booking.status}
                    </Tag>
                    <h3>{booking.propertyId?.title || t("Your listing")}</h3>
                    <p className="mb-1 text-sm text-slate-500">
                      {t("Request from")} {booking.requesterId?.fullname || t("A renter")}
                      {booking.requesterId?.email ? ` · ${booking.requesterId.email}` : ""}
                      {booking.requesterId?.mobile ? ` · ${booking.requesterId.mobile}` : ""}
                    </p>
                    {booking.payment ? (
                      <p className="mb-1 text-sm text-slate-600">
                        ₹{booking.payment.amount} · {t(booking.payment.method?.replace("_", " "))} · {t("Simulated only")}
                      </p>
                    ) : (
                      <p className="mb-1 text-sm text-slate-600">
                        {t("No payment was requested")}
                      </p>
                    )}
                    {booking.message && <p className="mb-0 text-slate-700">{booking.message}</p>}
                    <time className="mt-2 block text-xs text-slate-400">
                      {t("Received")} {new Date(booking.createdAt).toLocaleString()}
                    </time>
                  </div>
                  {booking.status === "Pending" && (
                    <div className="flex gap-2">
                      <Button onClick={() => updateBookingRequest(booking._id, "Declined")}>{t("Decline")}</Button>
                      <Button type="primary" onClick={() => updateBookingRequest(booking._id, "Accepted")}>{t("Accept request")}</Button>
                    </div>
                  )}
                </div>
              </Card>
            )) : (
              <Card className="empty-dashboard">
                <h3>{t("No booking requests yet")}</h3>
                <p>{t("Renter requests will appear here. No payment is taken when a request is sent.")}</p>
              </Card>
            )}
          </section>

          <section className="dashboard-subsection">
            <div className="dashboard-section-heading">
              <div>
                <h2>{t("Room visit requests")}</h2>
                <p>{t("Review the renter’s suggested date and time, then confirm or decline it.")}</p>
              </div>
            </div>
            {receivedVisits.length ? receivedVisits.map((visit) => (
              <Card key={visit._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag color={visit.status === "Pending" ? "blue" : visit.status === "Confirmed" ? "success" : "default"}>
                      {visit.status}
                    </Tag>
                    <h3>{visit.propertyId?.title || t("Your listing")}</h3>
                    <p className="mb-1 text-sm text-slate-500">
                      {t("Requested by")} {visit.requesterId?.fullname || t("A renter")}
                      {visit.requesterId?.email ? ` · ${visit.requesterId.email}` : ""}
                      {visit.requesterId?.mobile ? ` · ${visit.requesterId.mobile}` : ""}
                    </p>
                    <p className="mb-1 font-medium">{new Date(visit.scheduledAt).toLocaleString()}</p>
                    {visit.message && <p className="mb-0 text-slate-700">{visit.message}</p>}
                  </div>
                  {visit.status === "Pending" && (
                    <div className="flex gap-2">
                      <Button onClick={() => updateVisitRequest(visit._id, "Declined")}>{t("Decline")}</Button>
                      <Button type="primary" onClick={() => updateVisitRequest(visit._id, "Confirmed")}>{t("Confirm visit")}</Button>
                    </div>
                  )}
                </div>
              </Card>
            )) : (
              <Card className="empty-dashboard">
                <h3>{t("No room visit requests yet")}</h3>
                <p>{t("Renter visit requests will appear here.")}</p>
              </Card>
            )}
          </section>

          <div className="dashboard-section-heading">
            <div><h2>{t("Your listings")}</h2><p>{properties.length} {t("places listed")}</p></div>
            <Button type="primary" icon={<PlusOutlined />} onClick={openListingEditor} disabled={!ownerProfileReady}>
              {t(ownerProfileReady ? "Add a place" : "Complete account to add a place")}
            </Button>
          </div>
          {properties.length ? (
            <div className="listing-grid">
              {properties.map((property) => (
                <Card
                  key={property._id}
                  className="owner-listing-card"
                  cover={<img src={resolveMediaUrl(property.images?.[0]) || "/room-placeholder.svg"} alt={property.title} className="listing-image" onError={(event) => { event.currentTarget.src = "/room-placeholder.svg"; }} />}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <Tag color={property.status === "Available" ? "cyan" : "default"}>{t(property.status)}</Tag>
                  </div>
                  <h3 className="listing-title">{property.title}</h3>
                  <p className="listing-location">{property.locality}, {property.city}</p>
                  <p className="mb-4 font-bold text-slate-900">₹ {Number(property.monthlyRent).toLocaleString("en-IN")} <span className="text-xs font-normal text-slate-500">{t(" / month")}</span></p>
                  <div className="flex gap-2">
                    <Button block onClick={async () => {
                      try {
                        await http.put(`/api/properties/${property._id}`, { status: property.status === "Available" ? "Rented" : "Available" });
                        await loadDashboard();
                      } catch (error) {
                        message.error(error.response?.data?.message || "Unable to update listing");
                      }
                    }}>{t(property.status === "Available" ? "Mark rented" : "Mark available")}</Button>
                    <Button danger icon={<DeleteOutlined />} aria-label={`${t("Delete")} ${property.title}`} onClick={() => Modal.confirm({ title: t("Remove this listing?"), content: t("This also removes it from search results."), okText: t("Remove"), okButtonProps: { danger: true }, onOk: () => removeListing(property._id) })} />
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="empty-dashboard">
              <h3>{t("No listings yet")}</h3>
              <p>{t("Publish your first room, PG, or flat to start receiving enquiries.")}</p>
              <Button type="primary" onClick={openListingEditor} disabled={!ownerProfileReady}>
                {t(ownerProfileReady ? "Create a listing" : "Complete account to list")}
              </Button>
            </Card>
          )}
          </>}

          <Modal title={t("Add your place")} open={modalOpen} onCancel={closeListingModal} footer={null} forceRender>
            <Form form={form} layout="vertical" onFinish={createListing} initialValues={{ propertyType: "Room", furnishing: "Furnished", bedrooms: 1 }}>
              <Form.Item name="title" label={t("Listing title")} rules={[{ required: true }]}><Input maxLength={120} placeholder={t("Sunny private room near the metro")} /></Form.Item>
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="propertyType" label={t("Type")} rules={[{ required: true }]}><Select options={["PG", "Room", "Flat"].map((value) => ({ label: t(value), value }))} /></Form.Item>
                <Form.Item name="furnishing" label={t("Furnishing")}><Select options={["Furnished", "Semi-furnished", "Unfurnished"].map((value) => ({ label: t(value), value }))} /></Form.Item>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="postalCode" label={t("PIN code")}>
                  <Input
                    placeholder={t("6-digit PIN")}
                    inputMode="numeric"
                    maxLength={6}
                    onChange={() => setLocationCoordinates(null)}
                  />
                </Form.Item>
                <Form.Item label={t("Find address")}>
                  <Button
                    block
                    icon={<SearchOutlined />}
                    loading={pinLookupLoading}
                    onClick={lookupListingPin}
                  >
                    {t("Auto-fill from PIN")}
                  </Button>
                </Form.Item>
              </div>
              <p className="mb-3 -mt-2 text-sm text-gray-500">
                {t("PIN autofill is a suggestion. You can edit the address below; add GPS separately for accurate distance.")}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="city" label={t("City / district")} rules={[{ required: true }]}><Input placeholder="Mathura" /></Form.Item>
                <Form.Item name="state" label={t("State")}><Input placeholder="Uttar Pradesh" /></Form.Item>
              </div>
              <Form.Item name="locality" label={t("Area / post office")} rules={[{ required: true }]}><Input placeholder="Vrindavan" /></Form.Item>
              <Form.Item name="address" label={t("Address")}><Input placeholder={t("Street or nearby landmark")} /></Form.Item>
              <Button
                className="mb-4"
                htmlType="button"
                icon={<AimOutlined />}
                onClick={captureListingLocation}
              >
                {t(locationCoordinates ? "GPS location added" : "Add current GPS location")}
              </Button>
              {locationCoordinates && (
                <p className="location-help">
                  <EnvironmentOutlined /> {t("GPS coordinates are saved privately with this listing to help renters find nearby places.")}
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="monthlyRent" label={t("Monthly rent (₹)")} rules={[{ required: true }]}><InputNumber className="w-full" min={0} /></Form.Item>
                <Form.Item name="securityDeposit" label={t("Security deposit (₹)")}><InputNumber className="w-full" min={0} /></Form.Item>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="bedrooms" label={t("Bedrooms")}><InputNumber className="w-full" min={1} /></Form.Item>
                <Form.Item name="availableFrom" label={t("Available from")}><DatePicker className="w-full" /></Form.Item>
              </div>
              <Form.Item name="description" label={t("Description")} rules={[{ required: true }]}><TextArea rows={4} maxLength={3000} /></Form.Item>
              <Form.Item name="amenities" label={t("Amenities")} extra={t("Separate items with commas")}><Input placeholder={t("Wi-Fi, laundry, parking")} /></Form.Item>
              <Form.Item label={t("Room photos")}>
                <Alert
                  className="mb-3"
                  type="info"
                  showIcon
                  message={t("Upload real photos of the room")}
                  description={t("Photos are sent to Sightengine for an AI-generated image estimate, then saved with the configured storage provider. Cloudinary storage keeps listing photos available across devices and deployments. Detection can make mistakes and cannot guarantee authenticity.")}
                />
                <Checkbox
                  className="mb-3"
                  checked={photoAnalysisConsent}
                  onChange={(event) => setPhotoAnalysisConsent(event.target.checked)}
                >
                  {t("I agree to send these room photos to Sightengine for checking and save them with the configured storage provider.")}
                </Checkbox>
                <Upload
                  accept="image/jpeg,image/png,image/webp"
                  listType="picture"
                  fileList={photoFiles}
                  customRequest={uploadRoomPhoto}
                  onChange={({ fileList }) => setPhotoFiles(fileList)}
                  onRemove={removeUploadedPhoto}
                  beforeUpload={(file) => {
                    if (!photoAnalysisConsent) {
                      message.warning(t("Agree to the photo check before uploading."));
                      return Upload.LIST_IGNORE;
                    }
                    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                      message.error(t("Choose a JPEG, PNG, or WebP photo."));
                      return Upload.LIST_IGNORE;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      message.error(t("Each photo must be 5 MB or smaller."));
                      return Upload.LIST_IGNORE;
                    }
                    return true;
                  }}
                  maxCount={5}
                  disabled={!photoAnalysisConsent || photoFiles.some((file) => file.status === "uploading")}
                >
                  {photoFiles.length < 5 && (
                    <Button disabled={!photoAnalysisConsent || photoFiles.some((file) => file.status === "uploading")}>
                      {t("Choose photos (up to 5)")}
                    </Button>
                  )}
                </Upload>
              </Form.Item>
              <Form.Item name="contactPhone" label={t("Contact phone")}><Input placeholder={t("Phone renters can use")} /></Form.Item>
              <Button type="primary" htmlType="submit" loading={loading} block>{t("Publish listing")}</Button>
            </Form>
          </Modal>
        </>
      ) : (
        <>
          <section className="dashboard-subsection">
            <h2>{t("Saved places")}</h2>
            {savedPlaces.length ? (
              <div className="listing-grid">{savedPlaces.map((property) => <ListingCard key={property._id} property={property} initiallySaved onSavedChange={(id, saved) => { if (!saved) removeSaved(id); }} />)}</div>
            ) : <Card className="empty-dashboard"><h3>{t("Your shortlist is empty")}</h3><p>{t("Save a place you like and come back to it here.")}</p><Button type="primary" href="/">{t("Explore places")}</Button></Card>}
          </section>
          <section className="dashboard-subsection">
            <h2>{t("Room booking requests")}</h2>
            {bookingRequests.length ? bookingRequests.map((booking) => (
              <Card key={booking._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag color={booking.status === "Pending" ? "blue" : booking.status === "Accepted" ? "success" : "default"}>
                      {booking.status}
                    </Tag>
                    <h3>{booking.propertyId?.title || t("Listing no longer available")}</h3>
                    <p className="mb-1 text-sm text-slate-500">
                      {booking.propertyId?.locality}, {booking.propertyId?.city}
                    </p>
                    {booking.payment ? (
                      <p className="mb-0 text-sm">
                        ₹{booking.payment.amount} {t("demo payment")} · {t(booking.payment.method?.replace("_", " "))} · {t("No money charged")}
                      </p>
                    ) : (
                      <p className="mb-0 text-sm">{t("No payment was requested")}</p>
                    )}
                    {booking.message && <p className="mb-0 mt-2">{booking.message}</p>}
                    <p className="mb-0 mt-2 text-xs text-slate-500">
                      {t("Owner")}: {booking.ownerId?.fullname || t("Property owner")}
                    </p>
                  </div>
                  <time className="text-sm text-slate-500">
                    {new Date(booking.createdAt).toLocaleDateString()}
                  </time>
                </div>
              </Card>
            )) : <p className="text-slate-500">{t("You haven’t requested a room booking yet.")}</p>}
          </section>
          <section className="dashboard-subsection">
            <h2>{t("Room visit requests")}</h2>
            {visitRequests.length ? visitRequests.map((visit) => (
              <Card key={visit._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag color={visit.status === "Pending" ? "blue" : visit.status === "Confirmed" ? "success" : "default"}>
                      {visit.status}
                    </Tag>
                    <h3>{visit.propertyId?.title || t("Listing no longer available")}</h3>
                    <p className="mb-1 text-sm text-slate-500">
                      {visit.propertyId?.locality}, {visit.propertyId?.city}
                    </p>
                    <p className="mb-1 font-medium">{new Date(visit.scheduledAt).toLocaleString()}</p>
                    {visit.message && <p className="mb-0">{visit.message}</p>}
                    <p className="mb-0 mt-2 text-xs text-slate-500">
                      {t("Owner")}: {visit.ownerId?.fullname || t("Property owner")}
                    </p>
                  </div>
                </div>
              </Card>
            )) : <p className="text-slate-500">{t("You haven’t requested a room visit yet.")}</p>}
          </section>
          <section className="dashboard-subsection">
            <h2>{t("Enquiries sent")}</h2>
            {inquiries.length ? inquiries.map((item) => (
              <Card key={item._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag>{item.status}</Tag>
                    <h3>{item.propertyId?.title || t("Listing no longer available")}</h3>
                    <p className="mb-0 text-sm text-slate-500">{item.propertyId?.locality}, {item.propertyId?.city}</p>
                    <p className="mb-0 mt-2">{item.message}</p>
                  </div>
                  <div className="text-sm text-slate-500">{t("Owner")}: {item.ownerId?.fullname || t("Property owner")}</div>
                </div>
              </Card>
            )) : <p className="text-slate-500">{t("You haven’t contacted an owner yet.")}</p>}
          </section>
        </>
      )}
      <Modal title={t("Your profile")} open={profileOpen} onCancel={() => setProfileOpen(false)} footer={null} forceRender>
        <Form form={profileForm} layout="vertical" onFinish={updateProfile}>
          <Form.Item name="fullname" label={t("Full name")} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="mobile" label={t("Mobile number")} rules={[{ required: true }]}><Input /></Form.Item>
          {!isOwner && (
            <>
              <Form.Item name="city" label={t("Preferred city")}><Input placeholder={t("City you are searching in")} /></Form.Item>
              <Form.Item name="maxRent" label={t("Maximum monthly budget (₹)")}><InputNumber min={0} className="w-full" /></Form.Item>
            </>
          )}
          <Button type="primary" htmlType="submit" block>{t("Save profile")}</Button>
        </Form>
      </Modal>
      <Modal
        title={t("Take a live profile photo")}
        open={liveCameraOpen}
        onCancel={() => setLiveCameraOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <p className="mb-3 text-sm text-slate-600">
          {t("Allow camera access and take one new photo. This is saved as your private account profile photo; it is not compared with your government ID.")}
        </p>
        {cameraError && <Alert className="mb-3" type="error" showIcon message={cameraError} />}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="mb-4 max-h-80 w-full rounded-xl bg-slate-950 object-contain"
        />
        <Checkbox
          className="mb-4"
          checked={cameraConsent}
          onChange={(event) => setCameraConsent(event.target.checked)}
        >
          {t("I consent to saving this camera photo as my profile photo.")}
        </Checkbox>
        <Button
          type="primary"
          block
          loading={profilePhotoSaving}
          disabled={!liveCameraReady || !cameraConsent}
          onClick={captureOwnerProfilePhoto}
        >
          {t("Capture and save photo")}
        </Button>
      </Modal>
    </main>
  );
};

export default UserDashboard;
