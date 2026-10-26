import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Checkbox, DatePicker, Form, Input, InputNumber, Modal, Select, Tag, Upload, message } from "antd";
import {
  AimOutlined,
  BellOutlined,
  DeleteOutlined,
  EditOutlined,
  EnvironmentOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import ListingCard from "./ListingCard";
import http from "../../utils/http";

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
  const [inboxRefreshing, setInboxRefreshing] = useState(false);
  const [inboxError, setInboxError] = useState("");
  const [locationCoordinates, setLocationCoordinates] = useState(null);
  const [pinLookupLoading, setPinLookupLoading] = useState(false);
  const [photoFiles, setPhotoFiles] = useState([]);
  const [photoAnalysisConsent, setPhotoAnalysisConsent] = useState(false);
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
      setLoading(false);
    }
  }, [isOwner]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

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
      setProfile(data);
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

  return (
    <main className="user-dashboard">
      <div className="dashboard-section-heading user-welcome">
        <div className="app-page-title">
          <h1>{isOwner ? `Welcome, ${profile?.fullname || "owner"}` : `Welcome, ${profile?.fullname || "renter"}`}</h1>
          <p>{isOwner ? "Manage your listings and respond to people looking for a place." : "Keep your saved places and owner conversations together."}</p>
        </div>
        <Button icon={<EditOutlined />} onClick={openProfile}>Edit profile</Button>
      </div>

      {notifications.length > 0 && (
        <Card className="notifications-card">
          <div className="flex items-center justify-between gap-3">
            <h2><BellOutlined /> Notifications {unreadNotifications > 0 && <Tag color="cyan">{unreadNotifications} new</Tag>}</h2>
            {unreadNotifications > 0 && <Button type="link" onClick={markNotificationsRead}>Mark all read</Button>}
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
          <Alert
            className="mb-5"
            type={profile?.ownerVerificationStatus === "approved" ? "success" : "info"}
            showIcon
            message={(
              <span>
                Owner profile:{" "}
                <Tag color={{
                  approved: "success",
                  pending: "processing",
                  rejected: "error",
                }[profile?.ownerVerificationStatus] || "default"}>
                  {{
                    approved: "Admin reviewed",
                    pending: "Review pending",
                    rejected: "Review needed",
                    not_requested: "Not reviewed",
                  }[profile?.ownerVerificationStatus || "not_requested"]}
                </Tag>
              </span>
            )}
            description={(
              <div>
                <p className="mb-2">
                  This is an admin review of your owner profile. This app does not perform Aadhaar or selfie verification.
                  Do not upload or send identity documents here.
                </p>
                {profile?.ownerVerificationStatus !== "approved" && profile?.ownerVerificationStatus !== "pending" && (
                  <Button size="small" type="primary" onClick={requestOwnerVerification}>
                    Request admin review
                  </Button>
                )}
              </div>
            )}
          />
          <section className="dashboard-subsection owner-inbox-section">
            <div className="dashboard-section-heading">
              <div>
                <h2>
                  Enquiries received
                  {received.some((item) => item.status === "New") && (
                    <Tag color="blue" className="ml-2">
                      {received.filter((item) => item.status === "New").length} new
                    </Tag>
                  )}
                </h2>
                <p>Messages from people interested in your rooms. This inbox refreshes automatically.</p>
              </div>
              <Button
                icon={<ReloadOutlined />}
                loading={inboxRefreshing}
                onClick={() => refreshOwnerInbox({ manual: true })}
              >
                Refresh
              </Button>
            </div>
            {inboxError && (
              <Alert
                className="mb-4"
                type="error"
                showIcon
                message="Enquiries could not be loaded"
                description={inboxError}
                action={<Button size="small" onClick={() => refreshOwnerInbox({ manual: true })}>Try again</Button>}
              />
            )}
            {received.length ? received.map((item) => (
              <Card key={item._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag color={item.status === "New" ? "blue" : "default"}>{item.status}</Tag>
                    <h3>{item.propertyId?.title || "Your listing"}</h3>
                    <p className="mb-1 text-sm text-slate-500">
                      From {item.requesterId?.fullname || "A renter"}
                      {item.requesterId?.email ? ` · ${item.requesterId.email}` : ""}
                      {item.requesterId?.mobile ? ` · ${item.requesterId.mobile}` : ""}
                    </p>
                    <p className="mb-0 text-slate-700">{item.message}</p>
                    <time className="mt-2 block text-xs text-slate-400">
                      Received {new Date(item.createdAt).toLocaleString()}
                    </time>
                  </div>
                  {item.status === "New" && (
                    <div className="flex gap-2">
                      <Button onClick={() => updateInquiry(item._id, "Declined")}>Decline</Button>
                      <Button type="primary" onClick={() => updateInquiry(item._id, "Accepted")}>Accept</Button>
                    </div>
                  )}
                </div>
              </Card>
            )) : (
              !inboxError && (
                <Card className="empty-dashboard">
                  <h3>No enquiries yet</h3>
                  <p>When a renter contacts one of your listings, their message will appear here.</p>
                </Card>
              )
            )}
          </section>

          <section className="dashboard-subsection">
            <div className="dashboard-section-heading">
              <div>
                <h2>Room booking requests</h2>
                <p>These are requests with a ₹500 demo payment simulation. No money was collected. Accepting a request marks the listing as rented.</p>
              </div>
            </div>
            {receivedBookings.length ? receivedBookings.map((booking) => (
              <Card key={booking._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag color={booking.status === "Pending" ? "blue" : booking.status === "Accepted" ? "success" : "default"}>
                      {booking.status}
                    </Tag>
                    <h3>{booking.propertyId?.title || "Your listing"}</h3>
                    <p className="mb-1 text-sm text-slate-500">
                      Request from {booking.requesterId?.fullname || "A renter"}
                      {booking.requesterId?.email ? ` · ${booking.requesterId.email}` : ""}
                      {booking.requesterId?.mobile ? ` · ${booking.requesterId.mobile}` : ""}
                    </p>
                    <p className="mb-1 text-sm text-slate-600">
                      ₹{booking.payment?.amount} · {booking.payment?.method?.replace("_", " ")} · Simulated only
                    </p>
                    {booking.message && <p className="mb-0 text-slate-700">{booking.message}</p>}
                    <time className="mt-2 block text-xs text-slate-400">
                      Received {new Date(booking.createdAt).toLocaleString()}
                    </time>
                  </div>
                  {booking.status === "Pending" && (
                    <div className="flex gap-2">
                      <Button onClick={() => updateBookingRequest(booking._id, "Declined")}>Decline</Button>
                      <Button type="primary" onClick={() => updateBookingRequest(booking._id, "Accepted")}>Accept request</Button>
                    </div>
                  )}
                </div>
              </Card>
            )) : (
              <Card className="empty-dashboard">
                <h3>No booking requests yet</h3>
                <p>Renter requests will appear here. Demo payments are not real money.</p>
              </Card>
            )}
          </section>

          <section className="dashboard-subsection">
            <div className="dashboard-section-heading">
              <div>
                <h2>Room visit requests</h2>
                <p>Review the renter’s suggested date and time, then confirm or decline it.</p>
              </div>
            </div>
            {receivedVisits.length ? receivedVisits.map((visit) => (
              <Card key={visit._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag color={visit.status === "Pending" ? "blue" : visit.status === "Confirmed" ? "success" : "default"}>
                      {visit.status}
                    </Tag>
                    <h3>{visit.propertyId?.title || "Your listing"}</h3>
                    <p className="mb-1 text-sm text-slate-500">
                      Requested by {visit.requesterId?.fullname || "A renter"}
                      {visit.requesterId?.email ? ` · ${visit.requesterId.email}` : ""}
                      {visit.requesterId?.mobile ? ` · ${visit.requesterId.mobile}` : ""}
                    </p>
                    <p className="mb-1 font-medium">{new Date(visit.scheduledAt).toLocaleString()}</p>
                    {visit.message && <p className="mb-0 text-slate-700">{visit.message}</p>}
                  </div>
                  {visit.status === "Pending" && (
                    <div className="flex gap-2">
                      <Button onClick={() => updateVisitRequest(visit._id, "Declined")}>Decline</Button>
                      <Button type="primary" onClick={() => updateVisitRequest(visit._id, "Confirmed")}>Confirm visit</Button>
                    </div>
                  )}
                </div>
              </Card>
            )) : (
              <Card className="empty-dashboard">
                <h3>No room visit requests yet</h3>
                <p>Renter visit requests will appear here.</p>
              </Card>
            )}
          </section>

          <div className="dashboard-section-heading">
            <div><h2>Your listings</h2><p>{properties.length} places listed</p></div>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>Add a place</Button>
          </div>
          {properties.length ? (
            <div className="listing-grid">
              {properties.map((property) => (
                <Card
                  key={property._id}
                  className="owner-listing-card"
                  cover={<img src={property.images?.[0] || "/room-placeholder.svg"} alt={property.title} className="listing-image" onError={(event) => { event.currentTarget.src = "/room-placeholder.svg"; }} />}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <Tag color={property.status === "Available" ? "cyan" : "default"}>{property.status}</Tag>
                  </div>
                  <h3 className="listing-title">{property.title}</h3>
                  <p className="listing-location">{property.locality}, {property.city}</p>
                  <p className="mb-4 font-bold text-slate-900">₹ {Number(property.monthlyRent).toLocaleString("en-IN")} <span className="text-xs font-normal text-slate-500">/ month</span></p>
                  <div className="flex gap-2">
                    <Button block onClick={async () => {
                      try {
                        await http.put(`/api/properties/${property._id}`, { status: property.status === "Available" ? "Rented" : "Available" });
                        await loadDashboard();
                      } catch (error) {
                        message.error(error.response?.data?.message || "Unable to update listing");
                      }
                    }}>{property.status === "Available" ? "Mark rented" : "Mark available"}</Button>
                    <Button danger icon={<DeleteOutlined />} aria-label={`Delete ${property.title}`} onClick={() => Modal.confirm({ title: "Remove this listing?", content: "This also removes it from search results.", okText: "Remove", okButtonProps: { danger: true }, onOk: () => removeListing(property._id) })} />
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="empty-dashboard"><h3>No listings yet</h3><p>Publish your first room, PG, or flat to start receiving enquiries.</p><Button type="primary" onClick={() => setModalOpen(true)}>Create a listing</Button></Card>
          )}

          <Modal title="Add your place" open={modalOpen} onCancel={closeListingModal} footer={null} forceRender>
            <Form form={form} layout="vertical" onFinish={createListing} initialValues={{ propertyType: "Room", furnishing: "Furnished", bedrooms: 1 }}>
              <Form.Item name="title" label="Listing title" rules={[{ required: true }]}><Input maxLength={120} placeholder="Sunny private room near the metro" /></Form.Item>
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="propertyType" label="Type" rules={[{ required: true }]}><Select options={["PG", "Room", "Flat"].map((value) => ({ label: value, value }))} /></Form.Item>
                <Form.Item name="furnishing" label="Furnishing"><Select options={["Furnished", "Semi-furnished", "Unfurnished"].map((value) => ({ label: value, value }))} /></Form.Item>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="postalCode" label="PIN code">
                  <Input
                    placeholder="6-digit PIN"
                    inputMode="numeric"
                    maxLength={6}
                    onChange={() => setLocationCoordinates(null)}
                  />
                </Form.Item>
                <Form.Item label="Find address">
                  <Button
                    block
                    icon={<SearchOutlined />}
                    loading={pinLookupLoading}
                    onClick={lookupListingPin}
                  >
                    Auto-fill from PIN
                  </Button>
                </Form.Item>
              </div>
              <p className="mb-3 -mt-2 text-sm text-gray-500">
                PIN autofill is a suggestion. You can edit the address below; add GPS separately for accurate distance.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="city" label="City / district" rules={[{ required: true }]}><Input placeholder="Mathura" /></Form.Item>
                <Form.Item name="state" label="State"><Input placeholder="Uttar Pradesh" /></Form.Item>
              </div>
              <Form.Item name="locality" label="Area / post office" rules={[{ required: true }]}><Input placeholder="Vrindavan" /></Form.Item>
              <Form.Item name="address" label="Address"><Input placeholder="Street or nearby landmark" /></Form.Item>
              <Button
                className="mb-4"
                htmlType="button"
                icon={<AimOutlined />}
                onClick={captureListingLocation}
              >
                {locationCoordinates ? "GPS location added" : "Add current GPS location"}
              </Button>
              {locationCoordinates && (
                <p className="location-help">
                  <EnvironmentOutlined /> GPS coordinates are saved privately with this listing to help renters find nearby places.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="monthlyRent" label="Monthly rent (₹)" rules={[{ required: true }]}><InputNumber className="w-full" min={0} /></Form.Item>
                <Form.Item name="securityDeposit" label="Security deposit (₹)"><InputNumber className="w-full" min={0} /></Form.Item>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="bedrooms" label="Bedrooms"><InputNumber className="w-full" min={1} /></Form.Item>
                <Form.Item name="availableFrom" label="Available from"><DatePicker className="w-full" /></Form.Item>
              </div>
              <Form.Item name="description" label="Description" rules={[{ required: true }]}><TextArea rows={4} maxLength={3000} /></Form.Item>
              <Form.Item name="amenities" label="Amenities" extra="Separate items with commas"><Input placeholder="Wi-Fi, laundry, parking" /></Form.Item>
              <Form.Item label="Room photos">
                <Alert
                  className="mb-3"
                  type="info"
                  showIcon
                  message="Upload real photos of the room"
                  description="Photos are sent to Sightengine for an AI-generated image estimate before being saved. Detection can make mistakes and cannot guarantee authenticity. Testing is free; production usage may require a paid plan."
                />
                <Checkbox
                  className="mb-3"
                  checked={photoAnalysisConsent}
                  onChange={(event) => setPhotoAnalysisConsent(event.target.checked)}
                >
                  I agree to send these room photos to Sightengine for AI-generated image checking.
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
                      message.warning("Agree to the photo check before uploading.");
                      return Upload.LIST_IGNORE;
                    }
                    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                      message.error("Choose a JPEG, PNG, or WebP photo.");
                      return Upload.LIST_IGNORE;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      message.error("Each photo must be 5 MB or smaller.");
                      return Upload.LIST_IGNORE;
                    }
                    return true;
                  }}
                  maxCount={5}
                  disabled={!photoAnalysisConsent || photoFiles.some((file) => file.status === "uploading")}
                >
                  {photoFiles.length < 5 && (
                    <Button disabled={!photoAnalysisConsent || photoFiles.some((file) => file.status === "uploading")}>
                      Choose photos (up to 5)
                    </Button>
                  )}
                </Upload>
              </Form.Item>
              <Form.Item name="contactPhone" label="Contact phone"><Input placeholder="Phone renters can use" /></Form.Item>
              <Button type="primary" htmlType="submit" loading={loading} block>Publish listing</Button>
            </Form>
          </Modal>
        </>
      ) : (
        <>
          <section className="dashboard-subsection">
            <h2>Saved places</h2>
            {savedPlaces.length ? (
              <div className="listing-grid">{savedPlaces.map((property) => <ListingCard key={property._id} property={property} initiallySaved onSavedChange={(id, saved) => { if (!saved) removeSaved(id); }} />)}</div>
            ) : <Card className="empty-dashboard"><h3>Your shortlist is empty</h3><p>Save a place you like and come back to it here.</p><Button type="primary" href="/">Explore places</Button></Card>}
          </section>
          <section className="dashboard-subsection">
            <h2>Room booking requests</h2>
            {bookingRequests.length ? bookingRequests.map((booking) => (
              <Card key={booking._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag color={booking.status === "Pending" ? "blue" : booking.status === "Accepted" ? "success" : "default"}>
                      {booking.status}
                    </Tag>
                    <h3>{booking.propertyId?.title || "Listing no longer available"}</h3>
                    <p className="mb-1 text-sm text-slate-500">
                      {booking.propertyId?.locality}, {booking.propertyId?.city}
                    </p>
                    <p className="mb-0 text-sm">
                      ₹{booking.payment?.amount} demo payment · {booking.payment?.method?.replace("_", " ")} · No money charged
                    </p>
                    {booking.message && <p className="mb-0 mt-2">{booking.message}</p>}
                    <p className="mb-0 mt-2 text-xs text-slate-500">
                      Owner: {booking.ownerId?.fullname || "Property owner"}
                    </p>
                  </div>
                  <time className="text-sm text-slate-500">
                    {new Date(booking.createdAt).toLocaleDateString()}
                  </time>
                </div>
              </Card>
            )) : <p className="text-slate-500">You haven’t requested a room booking yet.</p>}
          </section>
          <section className="dashboard-subsection">
            <h2>Room visit requests</h2>
            {visitRequests.length ? visitRequests.map((visit) => (
              <Card key={visit._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag color={visit.status === "Pending" ? "blue" : visit.status === "Confirmed" ? "success" : "default"}>
                      {visit.status}
                    </Tag>
                    <h3>{visit.propertyId?.title || "Listing no longer available"}</h3>
                    <p className="mb-1 text-sm text-slate-500">
                      {visit.propertyId?.locality}, {visit.propertyId?.city}
                    </p>
                    <p className="mb-1 font-medium">{new Date(visit.scheduledAt).toLocaleString()}</p>
                    {visit.message && <p className="mb-0">{visit.message}</p>}
                    <p className="mb-0 mt-2 text-xs text-slate-500">
                      Owner: {visit.ownerId?.fullname || "Property owner"}
                    </p>
                  </div>
                </div>
              </Card>
            )) : <p className="text-slate-500">You haven’t requested a room visit yet.</p>}
          </section>
          <section className="dashboard-subsection">
            <h2>Enquiries sent</h2>
            {inquiries.length ? inquiries.map((item) => (
              <Card key={item._id} className="inquiry-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Tag>{item.status}</Tag>
                    <h3>{item.propertyId?.title || "Listing no longer available"}</h3>
                    <p className="mb-0 text-sm text-slate-500">{item.propertyId?.locality}, {item.propertyId?.city}</p>
                    <p className="mb-0 mt-2">{item.message}</p>
                  </div>
                  <div className="text-sm text-slate-500">Owner: {item.ownerId?.fullname || "Property owner"}</div>
                </div>
              </Card>
            )) : <p className="text-slate-500">You haven’t contacted an owner yet.</p>}
          </section>
        </>
      )}
      <Modal title="Your profile" open={profileOpen} onCancel={() => setProfileOpen(false)} footer={null} forceRender>
        <Form form={profileForm} layout="vertical" onFinish={updateProfile}>
          <Form.Item name="fullname" label="Full name" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="mobile" label="Mobile number" rules={[{ required: true }]}><Input /></Form.Item>
          {!isOwner && (
            <>
              <Form.Item name="city" label="Preferred city"><Input placeholder="City you are searching in" /></Form.Item>
              <Form.Item name="maxRent" label="Maximum monthly budget (₹)"><InputNumber min={0} className="w-full" /></Form.Item>
            </>
          )}
          <Button type="primary" htmlType="submit" block>Save profile</Button>
        </Form>
      </Modal>
    </main>
  );
};

export default UserDashboard;
