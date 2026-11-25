import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tabs,
  message,
} from "antd";
import {
  CommentOutlined,
  DeleteOutlined,
  EnvironmentOutlined,
  EyeOutlined,
  HomeOutlined,
  ReloadOutlined,
  StarOutlined,
  StopOutlined,
  TeamOutlined,
  UserSwitchOutlined,
} from "@ant-design/icons";
import http, { resolveMediaUrl } from "../../utils/http";
import { useLanguage } from "../../context/LanguageContextCore";

const STAT_META = {
  People: { icon: <TeamOutlined className="text-teal-700" />, bg: "bg-teal-50" },
  Owners: { icon: <UserSwitchOutlined className="text-emerald-700" />, bg: "bg-emerald-50" },
  Listings: { icon: <HomeOutlined className="text-sky-700" />, bg: "bg-sky-50" },
  Enquiries: { icon: <CommentOutlined className="text-amber-700" />, bg: "bg-amber-50" },
  Reviews: { icon: <StarOutlined className="text-indigo-700" />, bg: "bg-indigo-50" },
  Renters: { icon: <TeamOutlined className="text-slate-700" />, bg: "bg-slate-100" },
};

const AdminDashboard = () => {
  const { t } = useLanguage();
  const [properties, setProperties] = useState([]);
  const [users, setUsers] = useState([]);
  const [ownerVerificationRequests, setOwnerVerificationRequests] = useState([]);
  const [ownerIdentityDocuments, setOwnerIdentityDocuments] = useState([]);
  const [supportReports, setSupportReports] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [bookingRequests, setBookingRequests] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [identityDocumentPreviewUrl, setIdentityDocumentPreviewUrl] = useState("");
  const [identityDocumentPreviewOwner, setIdentityDocumentPreviewOwner] = useState("");
  const [identityDocumentLoading, setIdentityDocumentLoading] = useState(false);
  const [currentAdminId] = useState(() => {
    try {
      const user = JSON.parse(sessionStorage.getItem("userInfo") || "null");
      return user?.id || user?._id;
    } catch {
      return null;
    }
  });

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const [
        propertyList,
        userList,
        inquiryList,
        reviewList,
        stats,
        verificationList,
        bookingList,
        identityDocumentList,
        supportReportList,
      ] = await Promise.all([
        http.get("/api/admin/properties"),
        http.get("/api/user/get"),
        http.get("/api/admin/inquiries"),
        http.get("/api/admin/reviews"),
        http.get("/api/admin/overview"),
        http.get("/api/admin/owner-verification"),
        http.get("/api/bookings/admin"),
        http.get("/api/admin/owner-identity-documents"),
        http.get("/api/admin/support/reports"),
      ]);
      setProperties(propertyList.data);
      setUsers(userList.data);
      setInquiries(inquiryList.data);
      setReviews(reviewList.data);
      setOverview(stats.data);
      setOwnerVerificationRequests(verificationList.data);
      setBookingRequests(bookingList.data);
      setOwnerIdentityDocuments(identityDocumentList.data);
      setSupportReports(supportReportList.data);
    } catch (error) {
      message.error(
        error.response?.data?.message || "Unable to load admin dashboard"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => () => {
    if (identityDocumentPreviewUrl) {
      URL.revokeObjectURL(identityDocumentPreviewUrl);
    }
  }, [identityDocumentPreviewUrl]);

  const performAction = async (request, successText) => {
    try {
      await request();
      message.success(successText);
      await loadDashboard();
    } catch (error) {
      message.error(
        error.response?.data?.message || "Could not complete that admin action"
      );
    }
  };

  const openIdentityDocument = async (owner) => {
    try {
      setIdentityDocumentLoading(true);
      const { data } = await http.get(
        `/api/admin/owner-identity-documents/${owner._id}/image`,
        { responseType: "blob" }
      );
      setIdentityDocumentPreviewUrl(URL.createObjectURL(data));
      setIdentityDocumentPreviewOwner(`${owner.fullname} · ${owner.email}`);
    } catch (error) {
      message.error(
        error.response?.data?.message || "Unable to open this ID image"
      );
    } finally {
      setIdentityDocumentLoading(false);
    }
  };

  const closeIdentityDocument = () => {
    setIdentityDocumentPreviewUrl("");
    setIdentityDocumentPreviewOwner("");
  };

  const propertyColumns = [
    {
      title: t("Listing"),
      dataIndex: "title",
      render: (title, property) => (
        <div className="flex items-center gap-3 min-w-[220px]">
          <img
            src={resolveMediaUrl(property.images?.[0]) || "/room-placeholder.svg"}
            alt={title || ""}
            className="h-11 w-14 shrink-0 rounded-lg border border-slate-200 object-cover bg-slate-100"
            onError={(event) => {
              event.currentTarget.src = "/room-placeholder.svg";
            }}
          />
          <div className="min-w-0">
            <div className="truncate font-semibold text-slate-900">{title}</div>
            <div className="truncate text-xs text-slate-500">
              {property.propertyType} · {property.locality}, {property.city}{" "}
              {property.postalCode || ""}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: t("Owner"),
      render: (_, property) => (
        <span className="text-sm text-slate-700">
          {property.ownerId?.fullname || "Demo listing"}
        </span>
      ),
    },
    {
      title: t("Rent"),
      dataIndex: "monthlyRent",
      render: (rent) => (
        <span className="font-semibold text-slate-900">
          ₹{Number(rent).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      title: t("Availability"),
      dataIndex: "status",
      render: (status, property) => (
        <Select
          size="small"
          value={status}
          className="min-w-[110px]"
          aria-label={`Set listing availability for ${property.title}`}
          options={["Available", "Rented"].map((value) => ({
            value,
            label: t(value),
          }))}
          onChange={(value) =>
            performAction(
              () =>
                http.patch(`/api/admin/properties/${property._id}`, {
                  status: value,
                }),
              "Listing availability updated"
            )
          }
        />
      ),
    },
    {
      title: t("Actions"),
      render: (_, property) => (
        <Space wrap>
          <Popconfirm
            title={t("Remove this listing?")}
            description={t(
              "Related enquiries, reviews, and saved references will also be removed."
            )}
            onConfirm={() =>
              performAction(
                () => http.delete(`/api/admin/properties/${property._id}`),
                "Listing and related data removed"
              )
            }
            okText={t("Remove")}
            cancelText={t("Keep")}
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              {t("Remove")}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const userColumns = [
    {
      title: t("Name"),
      dataIndex: "fullname",
      render: (name) => (
        <span className="font-medium text-slate-900">{name}</span>
      ),
    },
    {
      title: t("Email"),
      dataIndex: "email",
      render: (email) => <span className="text-slate-600">{email}</span>,
    },
    {
      title: t("Role"),
      dataIndex: "role",
      render: (role, user) => (
        <Select
          size="small"
          value={role}
          className="min-w-[105px]"
          aria-label={`Change role for ${user.fullname}`}
          disabled={String(user._id) === String(currentAdminId)}
          options={["tenant", "owner", "admin"].map((value) => ({
            value,
            label: t(value),
          }))}
          onChange={(value) =>
            performAction(
              () => http.put(`/api/user/role/${user._id}`, { role: value }),
              "Account role updated"
            )
          }
        />
      ),
    },
    {
      title: t("Account"),
      dataIndex: "status",
      render: (active, user) => (
        <Space wrap>
          <Tag color={active ? "success" : "error"}>
            {active ? "Active" : "Disabled"}
          </Tag>
          <Button
            size="small"
            danger={active}
            disabled={String(user._id) === String(currentAdminId)}
            icon={<StopOutlined />}
            onClick={() =>
              performAction(
                () =>
                  http.put(`/api/user/status/${user._id}`, { status: !active }),
                active ? "Account disabled" : "Account activated"
              )
            }
          >
            {active ? "Disable" : "Activate"}
          </Button>
        </Space>
      ),
    },
  ];

  const ownerVerificationColumns = [
    {
      title: t("Owner"),
      dataIndex: "fullname",
      render: (name) => (
        <span className="font-medium text-slate-900">{name}</span>
      ),
    },
    {
      title: t("Contact"),
      render: (_, owner) => (
        <div className="text-xs sm:text-sm text-slate-600">
          <div>{owner.email}</div>
          <div className="text-slate-400">{owner.mobile}</div>
        </div>
      ),
    },
    {
      title: t("Request status"),
      dataIndex: "ownerVerificationStatus",
      render: (status) => (
        <Tag
          color={
            {
              pending: "processing",
              approved: "success",
              rejected: "error",
            }[status] || "default"
          }
        >
          {status === "approved"
            ? "Admin reviewed"
            : status === "pending"
            ? "Pending review"
            : "Review needed"}
        </Tag>
      ),
    },
    {
      title: t("Requested"),
      dataIndex: "createdAt",
      render: (date) => (
        <span className="text-slate-600">
          {new Date(date).toLocaleDateString()}
        </span>
      ),
    },
    {
      title: t("Actions"),
      render: (_, owner) => (
        <Space wrap>
          <Popconfirm
            title="Approve this owner profile?"
            description={t(
              "This is a manual profile review. Government IDs are handled separately in the Owner IDs tab."
            )}
            onConfirm={() =>
              performAction(
                () =>
                  http.patch(`/api/admin/owner-verification/${owner._id}`, {
                    status: "approved",
                  }),
                "Owner profile marked as reviewed"
              )
            }
            okText={t("Approve")}
            cancelText={t("Cancel")}
          >
            <Button
              size="small"
              type="primary"
              className="!bg-teal-700 hover:!bg-teal-800 !border-none"
              disabled={owner.ownerVerificationStatus === "approved"}
            >
              Approve after review
            </Button>
          </Popconfirm>
          <Button
            size="small"
            disabled={owner.ownerVerificationStatus === "rejected"}
            onClick={() =>
              performAction(
                () =>
                  http.patch(`/api/admin/owner-verification/${owner._id}`, {
                    status: "rejected",
                  }),
                "Owner profile marked for follow-up"
              )
            }
          >
            Needs follow-up
          </Button>
        </Space>
      ),
    },
  ];

  const ownerIdentityDocumentColumns = [
    {
      title: t("Owner"),
      dataIndex: "fullname",
      render: (name) => (
        <span className="font-medium text-slate-900">{name}</span>
      ),
    },
    {
      title: t("Email"),
      dataIndex: "email",
      render: (email) => <span className="text-slate-600">{email}</span>,
    },
    {
      title: t("ID type"),
      dataIndex: "ownerIdentityDocumentType",
      render: (type) =>
        ({
          pan: "PAN card",
          aadhaar: "Aadhaar card",
          voter_id: "Voter ID",
        }[type] || "Unknown"),
    },
    {
      title: t("Submitted"),
      dataIndex: "ownerIdentityDocumentUploadedAt",
      render: (date) => (date ? new Date(date).toLocaleDateString() : "—"),
    },
    {
      title: t("Review"),
      dataIndex: "ownerIdentityDocumentStatus",
      render: (status) => (
        <Tag
          color={
            {
              pending: "processing",
              approved: "success",
              rejected: "error",
            }[status] || "default"
          }
        >
          {{
            pending: "Pending",
            approved: "Reviewed",
            rejected: "Needs new ID",
          }[status] || status}
        </Tag>
      ),
    },
    {
      title: t("Admin actions"),
      render: (_, owner) => (
        <Space wrap>
          <Button
            size="small"
            icon={<EyeOutlined />}
            loading={identityDocumentLoading}
            onClick={() => openIdentityDocument(owner)}
          >
            View ID
          </Button>
          <Button
            size="small"
            type="primary"
            className="!bg-teal-700 hover:!bg-teal-800 !border-none"
            disabled={owner.ownerIdentityDocumentStatus === "approved"}
            onClick={() =>
              performAction(
                () =>
                  http.patch(
                    `/api/admin/owner-identity-documents/${owner._id}`,
                    { status: "approved" }
                  ),
                "ID marked as reviewed"
              )
            }
          >
            Mark reviewed
          </Button>
          <Button
            size="small"
            danger
            disabled={owner.ownerIdentityDocumentStatus === "rejected"}
            onClick={() =>
              performAction(
                () =>
                  http.patch(`/api/admin/owner-identity-documents/${owner._id}`, {
                    status: "rejected",
                  }),
                "Owner asked to submit a new ID"
              )
            }
          >
            Request new ID
          </Button>
        </Space>
      ),
    },
  ];

  const supportReportColumns = [
    {
      title: t("Report"),
      render: (_, report) => (
        <div>
          <Tag
            color={
              {
                fraud: "red",
                safety: "orange",
                crime: "volcano",
                other: "default",
              }[report.category] || "default"
            }
          >
            {{
              fraud: "Fraud",
              safety: "Safety",
              crime: "Crime",
              other: "Other",
            }[report.category] || report.category}
          </Tag>
          <small className="mt-1 block text-xs text-slate-400">
            {new Date(report.createdAt).toLocaleString()}
          </small>
        </div>
      ),
    },
    {
      title: t("Details"),
      dataIndex: "details",
      render: (details) => (
        <span className="line-clamp-3 max-w-xs text-sm text-slate-700">
          {details}
        </span>
      ),
    },
    {
      title: t("Reported account / listing"),
      render: (_, report) => (
        <div className="text-xs sm:text-sm text-slate-700 space-y-0.5">
          {report.reportedAccountContact && (
            <div>Account: {report.reportedAccountContact}</div>
          )}
          {report.listingUrl && (
            <a
              href={report.listingUrl}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-teal-700 hover:underline"
            >
              {t("Open listing link")}
            </a>
          )}
          {!report.reportedAccountContact && !report.listingUrl && (
            <span className="text-slate-400">Not provided</span>
          )}
        </div>
      ),
    },
    {
      title: t("Reporter contact"),
      dataIndex: "reporterContact",
      render: (contact) => contact || <span className="text-slate-400">Not provided</span>,
    },
    {
      title: t("Admin status"),
      dataIndex: "status",
      render: (status, report) => (
        <Select
          size="small"
          value={status}
          className="min-w-[120px]"
          aria-label={`Update report status ${report._id}`}
          options={[
            { value: "new", label: t("New") },
            { value: "reviewing", label: t("Reviewing") },
            { value: "resolved", label: t("Resolved") },
            { value: "no_action", label: t("No action") },
          ]}
          onChange={(value) =>
            performAction(
              () =>
                http.patch(`/api/admin/support/reports/${report._id}`, {
                  status: value,
                }),
              "Support report status updated"
            )
          }
        />
      ),
    },
  ];

  const inquiryColumns = [
    {
      title: t("Renter"),
      render: (_, inquiry) => (
        <span className="font-medium text-slate-900">
          {inquiry.requesterId?.fullname || t("Unknown renter")}
        </span>
      ),
    },
    {
      title: t("Listing"),
      render: (_, inquiry) =>
        inquiry.propertyId ? (
          <span className="text-slate-700">
            {inquiry.propertyId.title} · {inquiry.propertyId.city}
          </span>
        ) : (
          <span className="text-slate-400">Listing removed</span>
        ),
    },
    {
      title: t("Message"),
      dataIndex: "message",
      render: (text) => (
        <span className="line-clamp-2 max-w-sm text-sm text-slate-600">
          {text}
        </span>
      ),
    },
    {
      title: t("Status"),
      dataIndex: "status",
      render: (status, inquiry) => (
        <Select
          size="small"
          value={status}
          className="min-w-[120px]"
          aria-label="Update enquiry status"
          options={["New", "Responded", "Accepted", "Declined"].map(
            (value) => ({ value, label: t(value) })
          )}
          onChange={(value) =>
            performAction(
              () =>
                http.patch(`/api/admin/inquiries/${inquiry._id}`, {
                  status: value,
                }),
              "Enquiry status updated"
            )
          }
        />
      ),
    },
    {
      title: t("Action"),
      render: (_, inquiry) => (
        <Popconfirm
          title="Remove this enquiry?"
          onConfirm={() =>
            performAction(
              () => http.delete(`/api/admin/inquiries/${inquiry._id}`),
              "Enquiry removed"
            )
          }
          okText={t("Remove")}
          cancelText={t("Keep")}
        >
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            aria-label="Remove enquiry"
          />
        </Popconfirm>
      ),
    },
  ];

  const bookingColumns = [
    {
      title: t("Listing"),
      render: (_, booking) =>
        booking.propertyId ? (
          <span className="font-medium text-slate-900">
            {booking.propertyId.title} · {booking.propertyId.city}
          </span>
        ) : (
          <span className="text-slate-400">Listing removed</span>
        ),
    },
    {
      title: t("Renter"),
      render: (_, booking) =>
        booking.requesterId?.fullname || t("Unknown renter"),
    },
    {
      title: t("Owner"),
      render: (_, booking) => booking.ownerId?.fullname || t("Unknown owner"),
    },
    {
      title: t("Status"),
      dataIndex: "status",
      render: (status) => (
        <Tag
          color={
            status === "Pending"
              ? "blue"
              : status === "Accepted"
              ? "success"
              : "default"
          }
        >
          {status}
        </Tag>
      ),
    },
    {
      title: t("Payment"),
      render: (_, booking) => (
        <span className="text-xs sm:text-sm text-slate-600">
          {booking.payment
            ? `₹${booking.payment.amount} demo · ${booking.payment.method || "unknown"}`
            : t("No payment was requested")}
        </span>
      ),
    },
    {
      title: t("Notice"),
      render: () => <Tag color="gold">{t("No money collected")}</Tag>,
    },
  ];

  const reviewColumns = [
    {
      title: t("Renter"),
      render: (_, review) => (
        <span className="font-medium text-slate-900">
          {review.reviewerId?.fullname || t("Unknown renter")}
        </span>
      ),
    },
    {
      title: t("Listing"),
      render: (_, review) =>
        review.propertyId ? (
          <span className="text-slate-700">
            {review.propertyId.title} · {review.propertyId.city}
          </span>
        ) : (
          <span className="text-slate-400">Listing removed</span>
        ),
    },
    {
      title: t("Rating"),
      dataIndex: "rating",
      render: (rating) => (
        <span className="font-semibold text-amber-600">{rating} / 5</span>
      ),
    },
    {
      title: t("Review"),
      dataIndex: "comment",
      render: (comment) => (
        <span className="line-clamp-2 max-w-sm text-sm text-slate-600">
          {comment}
        </span>
      ),
    },
    {
      title: t("Action"),
      render: (_, review) => (
        <Popconfirm
          title="Remove this review?"
          onConfirm={() =>
            performAction(
              () => http.delete(`/api/admin/reviews/${review._id}`),
              "Review removed"
            )
          }
          okText={t("Remove")}
          cancelText={t("Keep")}
        >
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            aria-label="Remove review"
          />
        </Popconfirm>
      ),
    },
  ];

  const pendingOwnerReviews = ownerVerificationRequests.filter(
    (owner) => owner.ownerVerificationStatus === "pending"
  ).length;
  const pendingOwnerIds = ownerIdentityDocuments.filter(
    (owner) => owner.ownerIdentityDocumentStatus === "pending"
  ).length;
  const newSupportReports = supportReports.filter(
    (report) => report.status === "new"
  ).length;

  const tabs = [
    {
      key: "listings",
      label: `${t("Listings")} (${properties.length})`,
      children: (
        <Card className="!rounded-2xl !border-slate-200/80 !shadow-2xs">
          <Table
            rowKey="_id"
            dataSource={properties}
            columns={propertyColumns}
            loading={loading}
            pagination={{ pageSize: 8, size: "small" }}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
    {
      key: "people",
      label: `${t("People")} (${users.length})`,
      children: (
        <Card className="!rounded-2xl !border-slate-200/80 !shadow-2xs">
          <Table
            rowKey="_id"
            dataSource={users}
            columns={userColumns}
            loading={loading}
            pagination={{ pageSize: 8, size: "small" }}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
    {
      key: "owner-verification",
      label: `${t("Owner review")} (${pendingOwnerReviews})`,
      children: (
        <Card className="!rounded-2xl !border-slate-200/80 !shadow-2xs">
          <Alert
            className="!mb-4 !rounded-xl"
            type="warning"
            showIcon
            message={t("Manual owner-profile review")}
            description={t(
              "Government-ID images are reviewed separately in the Owner IDs tab."
            )}
          />
          <Table
            rowKey="_id"
            dataSource={ownerVerificationRequests}
            columns={ownerVerificationColumns}
            loading={loading}
            pagination={{ pageSize: 8, size: "small" }}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
    {
      key: "owner-ids",
      label: `${t("Owner IDs")} (${pendingOwnerIds})`,
      children: (
        <Card className="!rounded-2xl !border-slate-200/80 !shadow-2xs">
          <Alert
            className="!mb-4 !rounded-xl"
            type="warning"
            showIcon
            message={t("Sensitive identity documents")}
            description={t(
              "Only admins can load these encrypted images. Review only what is necessary, do not download or share them, and keep them confidential."
            )}
          />
          <Table
            rowKey="_id"
            dataSource={ownerIdentityDocuments}
            columns={ownerIdentityDocumentColumns}
            loading={loading}
            pagination={{ pageSize: 8, size: "small" }}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
    {
      key: "support-reports",
      label: `${t("Help & support")} (${newSupportReports})`,
      children: (
        <Card className="!rounded-2xl !border-slate-200/80 !shadow-2xs">
          <Alert
            className="!mb-4 !rounded-xl"
            type="warning"
            showIcon
            message={t("Review reports carefully")}
            description={t(
              "Reports are allegations, not proof. Nothing is automatically disabled. Only admins can disable an account, using the People tab after reviewing the information."
            )}
          />
          <Table
            rowKey="_id"
            dataSource={supportReports}
            columns={supportReportColumns}
            loading={loading}
            pagination={{ pageSize: 8, size: "small" }}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
    {
      key: "enquiries",
      label: `${t("Enquiries")} (${inquiries.length})`,
      children: (
        <Card className="!rounded-2xl !border-slate-200/80 !shadow-2xs">
          <Table
            rowKey="_id"
            dataSource={inquiries}
            columns={inquiryColumns}
            loading={loading}
            pagination={{ pageSize: 8, size: "small" }}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
    {
      key: "bookings",
      label: `${t("Bookings")} (${bookingRequests.length})`,
      children: (
        <Card className="!rounded-2xl !border-slate-200/80 !shadow-2xs">
          <Alert
            className="!mb-4 !rounded-xl"
            type="warning"
            showIcon
            message={t("Demo booking payments only")}
            description={t(
              "These records simulate a ₹500 booking token for testing. No real payment has been processed."
            )}
          />
          <Table
            rowKey="_id"
            dataSource={bookingRequests}
            columns={bookingColumns}
            loading={loading}
            pagination={{ pageSize: 8, size: "small" }}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
    {
      key: "reviews",
      label: `${t("Reviews")} (${reviews.length})`,
      children: (
        <Card className="!rounded-2xl !border-slate-200/80 !shadow-2xs">
          <Table
            rowKey="_id"
            dataSource={reviews}
            columns={reviewColumns}
            loading={loading}
            pagination={{ pageSize: 8, size: "small" }}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
  ];

  const statItems = overview
    ? [
        ["People", overview.totalUsers],
        ["Owners", overview.owners],
        ["Listings", overview.totalListings],
        ["Enquiries", overview.totalInquiries],
        ["Reviews", overview.totalReviews],
        ["Renters", overview.renters],
      ]
    : [];

  return (
    <main className="w-full space-y-6 sm:space-y-8">
      {/* Page Title */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-block rounded-full bg-teal-50 px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-teal-700">
            {t("Admin")}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t("Marketplace control room")}
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            {t("Manage listings and accounts, and review owner profiles.")}
          </p>
        </div>
      </div>

      {/* Overview KPI Grid */}
      {overview && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {statItems.map(([label, value]) => {
            const meta = STAT_META[label] || {
              icon: <TeamOutlined className="text-teal-700" />,
              bg: "bg-teal-50",
            };
            return (
              <div
                key={label}
                className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-2xs transition-colors hover:border-teal-600/40"
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base ${meta.bg}`}
                >
                  {meta.icon}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-slate-500">
                    {t(label)}
                  </div>
                  <div className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                    {Number(value ?? 0).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Marketplace Management Section */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 shadow-2xs">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              {t("Manage the marketplace")}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              {t(
                "Each change is saved immediately. Removing a listing also removes its enquiries and reviews."
              )}
            </p>
          </div>
          <Button
            icon={<ReloadOutlined />}
            onClick={loadDashboard}
            loading={loading}
            className="!h-9 !rounded-xl !font-medium self-start sm:self-auto shrink-0"
          >
            {t("Refresh")}
          </Button>
        </div>

        <Tabs
          items={tabs}
          className="[&_.ant-tabs-nav]:!mb-4 [&_.ant-tabs-nav-list]:!gap-1"
        />
      </section>

      {/* Private Owner ID Modal */}
      <Modal
        title={
          <div className="pr-6">
            <div className="text-base font-bold text-slate-900">
              {t("Private owner ID")}
            </div>
            <div className="text-xs font-normal text-slate-500">
              {identityDocumentPreviewOwner}
            </div>
          </div>
        }
        open={Boolean(identityDocumentPreviewUrl)}
        onCancel={closeIdentityDocument}
        footer={null}
        destroyOnHidden
        width={720}
      >
        {identityDocumentPreviewUrl && (
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-900/5 p-3">
            <img
              src={identityDocumentPreviewUrl}
              alt="Government ID submitted by the owner"
              className="mx-auto max-h-[65vh] max-w-full rounded-lg object-contain"
            />
          </div>
        )}
      </Modal>

      {/* Popular Cities Breakdown */}
      {overview?.popularCities?.length > 0 && (
        <section className="space-y-3.5 pt-1">
          <div className="flex items-center gap-2">
            <EnvironmentOutlined className="text-teal-700" />
            <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              {t("Popular cities")}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 sm:gap-4">
            {overview.popularCities.map((city) => (
              <div
                key={city.city}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs transition-colors hover:border-teal-600/40"
              >
                <div className="text-base font-bold text-slate-900">
                  {city.city}
                </div>
                <div className="mt-1.5 text-xs font-medium text-teal-700">
                  {city.listings} {t("available")}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {t("Avg rent")} ₹{" "}
                  <span className="font-semibold text-slate-700">
                    {Number(city.averageRent).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
};

export default AdminDashboard;