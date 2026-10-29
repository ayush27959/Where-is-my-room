import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Modal, Popconfirm, Select, Space, Table, Tag, Tabs, message } from "antd";
import {
  DeleteOutlined,
  EyeOutlined,
  StopOutlined,
} from "@ant-design/icons";
import http from "../../utils/http";
import { useLanguage } from "../../context/LanguageContextCore";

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
      const [propertyList, userList, inquiryList, reviewList, stats, verificationList, bookingList, identityDocumentList, supportReportList] = await Promise.all([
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
      message.error(error.response?.data?.message || "Unable to load admin dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => () => {
    if (identityDocumentPreviewUrl) URL.revokeObjectURL(identityDocumentPreviewUrl);
  }, [identityDocumentPreviewUrl]);

  const performAction = async (request, successText) => {
    try {
      await request();
      message.success(successText);
      await loadDashboard();
    } catch (error) {
      message.error(error.response?.data?.message || "Could not complete that admin action");
    }
  };

  const openIdentityDocument = async (owner) => {
    try {
      setIdentityDocumentLoading(true);
      const { data } = await http.get(`/api/admin/owner-identity-documents/${owner._id}/image`, {
        responseType: "blob",
      });
      setIdentityDocumentPreviewUrl(URL.createObjectURL(data));
      setIdentityDocumentPreviewOwner(`${owner.fullname} · ${owner.email}`);
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to open this ID image");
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
        <div className="admin-listing-cell">
          <img
            src={property.images?.[0] || "/room-placeholder.svg"}
            alt=""
            onError={(event) => { event.currentTarget.src = "/room-placeholder.svg"; }}
          />
          <span>
            <strong>{title}</strong>
            <small>{property.propertyType} · {property.locality}, {property.city} {property.postalCode || ""}</small>
          </span>
        </div>
      ),
    },
    {
      title: t("Owner"),
      render: (_, property) => property.ownerId?.fullname || "Demo listing",
    },
    {
      title: t("Rent"),
      dataIndex: "monthlyRent",
      render: (rent) => `₹${Number(rent).toLocaleString("en-IN")} / mo`,
    },
    {
      title: t("Availability"),
      dataIndex: "status",
      render: (status, property) => (
        <Select
          size="small"
          value={status}
          aria-label={`Set listing availability for ${property.title}`}
          options={["Available", "Rented"].map((value) => ({ value, label: t(value) }))}
          onChange={(value) => performAction(
            () => http.patch(`/api/admin/properties/${property._id}`, { status: value }),
            "Listing availability updated",
          )}
        />
      ),
    },
    {
      title: t("Actions"),
      render: (_, property) => (
        <Space wrap>
          <Popconfirm
            title={t("Remove this listing?")}
            description={t("Related enquiries, reviews, and saved references will also be removed.")}
            onConfirm={() => performAction(
              () => http.delete(`/api/admin/properties/${property._id}`),
              "Listing and related data removed",
            )}
            okText={t("Remove")}
            cancelText={t("Keep")}
          >
            <Button size="small" danger icon={<DeleteOutlined />}>{t("Remove")}</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const userColumns = [
    { title: t("Name"), dataIndex: "fullname" },
    { title: t("Email"), dataIndex: "email" },
    {
      title: t("Role"),
      dataIndex: "role",
      render: (role, user) => (
        <Select
          size="small"
          value={role}
          aria-label={`Change role for ${user.fullname}`}
          disabled={String(user._id) === String(currentAdminId)}
          options={["tenant", "owner", "admin"].map((value) => ({ value, label: t(value) }))}
          onChange={(value) => performAction(
            () => http.put(`/api/user/role/${user._id}`, { role: value }),
            "Account role updated",
          )}
        />
      ),
    },
    {
      title: t("Account"),
      dataIndex: "status",
      render: (active, user) => (
        <Space>
          <Tag color={active ? "success" : "error"}>{active ? "Active" : "Disabled"}</Tag>
          <Button
            size="small"
            danger={active}
            disabled={String(user._id) === String(currentAdminId)}
            icon={<StopOutlined />}
            onClick={() => performAction(
              () => http.put(`/api/user/status/${user._id}`, { status: !active }),
              active ? "Account disabled" : "Account activated",
            )}
          >
            {active ? "Disable" : "Activate"}
          </Button>
        </Space>
      ),
    },
  ];

  const ownerVerificationColumns = [
    { title: t("Owner"), dataIndex: "fullname" },
    { title: t("Contact"), render: (_, owner) => <>{owner.email}<br />{owner.mobile}</> },
    {
      title: t("Request status"),
      dataIndex: "ownerVerificationStatus",
      render: (status) => (
        <Tag color={{ pending: "processing", approved: "success", rejected: "error" }[status] || "default"}>
          {status === "approved" ? "Admin reviewed" : status === "pending" ? "Pending review" : "Review needed"}
        </Tag>
      ),
    },
    {
      title: t("Requested"),
      dataIndex: "createdAt",
      render: (date) => new Date(date).toLocaleDateString(),
    },
    {
      title: t("Actions"),
      render: (_, owner) => (
        <Space wrap>
          <Popconfirm
            title="Approve this owner profile?"
            description={t("This is a manual profile review. Government IDs are handled separately in the Owner IDs tab.")}
            onConfirm={() => performAction(
              () => http.patch(`/api/admin/owner-verification/${owner._id}`, { status: "approved" }),
              "Owner profile marked as reviewed",
            )}
            okText={t("Approve")}
            cancelText={t("Cancel")}
          >
            <Button size="small" type="primary" disabled={owner.ownerVerificationStatus === "approved"}>
              Approve after review
            </Button>
          </Popconfirm>
          <Button
            size="small"
            disabled={owner.ownerVerificationStatus === "rejected"}
            onClick={() => performAction(
              () => http.patch(`/api/admin/owner-verification/${owner._id}`, { status: "rejected" }),
              "Owner profile marked for follow-up",
            )}
          >
            Needs follow-up
          </Button>
        </Space>
      ),
    },
  ];

  const ownerIdentityDocumentColumns = [
    { title: t("Owner"), dataIndex: "fullname" },
    { title: t("Email"), dataIndex: "email" },
    {
      title: t("ID type"),
      dataIndex: "ownerIdentityDocumentType",
      render: (type) => ({
        pan: "PAN card",
        aadhaar: "Aadhaar card",
        voter_id: "Voter ID",
      }[type] || "Unknown"),
    },
    {
      title: t("Submitted"),
      dataIndex: "ownerIdentityDocumentUploadedAt",
      render: (date) => date ? new Date(date).toLocaleDateString() : "—",
    },
    {
      title: t("Review"),
      dataIndex: "ownerIdentityDocumentStatus",
      render: (status) => (
        <Tag color={{ pending: "processing", approved: "success", rejected: "error" }[status] || "default"}>
          {{ pending: "Pending", approved: "Reviewed", rejected: "Needs new ID" }[status] || status}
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
            disabled={owner.ownerIdentityDocumentStatus === "approved"}
            onClick={() => performAction(
              () => http.patch(`/api/admin/owner-identity-documents/${owner._id}`, { status: "approved" }),
              "ID marked as reviewed",
            )}
          >
            Mark reviewed
          </Button>
          <Button
            size="small"
            danger
            disabled={owner.ownerIdentityDocumentStatus === "rejected"}
            onClick={() => performAction(
              () => http.patch(`/api/admin/owner-identity-documents/${owner._id}`, { status: "rejected" }),
              "Owner asked to submit a new ID",
            )}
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
          <Tag color={{
            fraud: "red",
            safety: "orange",
            crime: "volcano",
            other: "default",
          }[report.category] || "default"}>
            {{ fraud: "Fraud", safety: "Safety", crime: "Crime", other: "Other" }[report.category] || report.category}
          </Tag>
          <small className="block">{new Date(report.createdAt).toLocaleString()}</small>
        </div>
      ),
    },
    {
      title: t("Details"),
      dataIndex: "details",
      render: (details) => <span className="admin-table-message">{details}</span>,
    },
    {
      title: t("Reported account / listing"),
      render: (_, report) => (
        <div className="text-sm">
          {report.reportedAccountContact && <div>Account: {report.reportedAccountContact}</div>}
          {report.listingUrl && (
            <a href={report.listingUrl} target="_blank" rel="noreferrer">{t("Open listing link")}</a>
          )}
          {!report.reportedAccountContact && !report.listingUrl && "Not provided"}
        </div>
      ),
    },
    {
      title: t("Reporter contact"),
      dataIndex: "reporterContact",
      render: (contact) => contact || "Not provided",
    },
    {
      title: t("Admin status"),
      dataIndex: "status",
      render: (status, report) => (
        <Select
          size="small"
          value={status}
          aria-label={`Update report status ${report._id}`}
          options={[
            { value: "new", label: t("New") },
            { value: "reviewing", label: t("Reviewing") },
            { value: "resolved", label: t("Resolved") },
            { value: "no_action", label: t("No action") },
          ]}
          onChange={(value) => performAction(
            () => http.patch(`/api/admin/support/reports/${report._id}`, { status: value }),
            "Support report status updated",
          )}
        />
      ),
    },
  ];

  const inquiryColumns = [
    { title: t("Renter"), render: (_, inquiry) => inquiry.requesterId?.fullname || t("Unknown renter") },
    {
      title: t("Listing"),
      render: (_, inquiry) => inquiry.propertyId
        ? `${inquiry.propertyId.title} · ${inquiry.propertyId.city}`
        : "Listing removed",
    },
    {
      title: t("Message"),
      dataIndex: "message",
      render: (text) => <span className="admin-table-message">{text}</span>,
    },
    {
      title: t("Status"),
      dataIndex: "status",
      render: (status, inquiry) => (
        <Select
          size="small"
          value={status}
          aria-label="Update enquiry status"
          options={["New", "Responded", "Accepted", "Declined"].map((value) => ({ value, label: t(value) }))}
          onChange={(value) => performAction(
            () => http.patch(`/api/admin/inquiries/${inquiry._id}`, { status: value }),
            "Enquiry status updated",
          )}
        />
      ),
    },
    {
      title: t("Action"),
      render: (_, inquiry) => (
        <Popconfirm
          title="Remove this enquiry?"
          onConfirm={() => performAction(
            () => http.delete(`/api/admin/inquiries/${inquiry._id}`),
            "Enquiry removed",
          )}
          okText={t("Remove")}
          cancelText={t("Keep")}
        >
          <Button size="small" danger icon={<DeleteOutlined />} aria-label="Remove enquiry" />
        </Popconfirm>
      ),
    },
  ];

  const bookingColumns = [
    {
      title: t("Listing"),
      render: (_, booking) => booking.propertyId
        ? `${booking.propertyId.title} · ${booking.propertyId.city}`
        : "Listing removed",
    },
    { title: t("Renter"), render: (_, booking) => booking.requesterId?.fullname || t("Unknown renter") },
    { title: t("Owner"), render: (_, booking) => booking.ownerId?.fullname || t("Unknown owner") },
    {
      title: t("Status"),
      dataIndex: "status",
      render: (status) => (
        <Tag color={status === "Pending" ? "blue" : status === "Accepted" ? "success" : "default"}>
          {status}
        </Tag>
      ),
    },
    {
      title: t("Payment"),
      render: (_, booking) => `₹${booking.payment?.amount || 0} demo · ${booking.payment?.method || "unknown"}`,
    },
    {
      title: t("Notice"),
      render: () => <Tag color="gold">{t("No money collected")}</Tag>,
    },
  ];

  const reviewColumns = [
    { title: t("Renter"), render: (_, review) => review.reviewerId?.fullname || t("Unknown renter") },
    {
      title: t("Listing"),
      render: (_, review) => review.propertyId
        ? `${review.propertyId.title} · ${review.propertyId.city}`
        : "Listing removed",
    },
    { title: t("Rating"), dataIndex: "rating", render: (rating) => `${rating} / 5` },
    { title: t("Review"), dataIndex: "comment", render: (comment) => <span className="admin-table-message">{comment}</span> },
    {
      title: t("Action"),
      render: (_, review) => (
        <Popconfirm
          title="Remove this review?"
          onConfirm={() => performAction(
            () => http.delete(`/api/admin/reviews/${review._id}`),
            "Review removed",
          )}
          okText={t("Remove")}
          cancelText={t("Keep")}
        >
          <Button size="small" danger icon={<DeleteOutlined />} aria-label="Remove review" />
        </Popconfirm>
      ),
    },
  ];

  const tabs = [
    {
      key: "listings",
      label: `${t("Listings")} (${properties.length})`,
      children: (
        <Card className="admin-users-card">
          <Table
            rowKey="_id"
            dataSource={properties}
            columns={propertyColumns}
            loading={loading}
            pagination={{ pageSize: 8 }}
            scroll={{ x: 900 }}
          />
        </Card>
      ),
    },
    {
      key: "people",
      label: `${t("People")} (${users.length})`,
      children: (
        <Card className="admin-users-card">
          <Table
            rowKey="_id"
            dataSource={users}
            columns={userColumns}
            loading={loading}
            pagination={{ pageSize: 8 }}
            scroll={{ x: 700 }}
          />
        </Card>
      ),
    },
    {
      key: "owner-verification",
      label: `${t("Owner review")} (${ownerVerificationRequests.filter((owner) => owner.ownerVerificationStatus === "pending").length})`,
      children: (
        <Card className="admin-users-card">
          <Alert
            className="mb-4"
            type="warning"
            showIcon
            message={t("Manual owner-profile review")}
            description={t("Government-ID images are reviewed separately in the Owner IDs tab.")}
          />
          <Table
            rowKey="_id"
            dataSource={ownerVerificationRequests}
            columns={ownerVerificationColumns}
            loading={loading}
            pagination={{ pageSize: 8 }}
            scroll={{ x: 800 }}
          />
        </Card>
      ),
    },
    {
      key: "owner-ids",
      label: `${t("Owner IDs")} (${ownerIdentityDocuments.filter((owner) => owner.ownerIdentityDocumentStatus === "pending").length})`,
      children: (
        <Card className="admin-users-card">
          <Alert
            className="mb-4"
            type="warning"
            showIcon
            message={t("Sensitive identity documents")}
            description={t("Only admins can load these encrypted images. Review only what is necessary, do not download or share them, and keep them confidential.")}
          />
          <Table
            rowKey="_id"
            dataSource={ownerIdentityDocuments}
            columns={ownerIdentityDocumentColumns}
            loading={loading}
            pagination={{ pageSize: 8 }}
            scroll={{ x: 950 }}
          />
        </Card>
      ),
    },
    {
      key: "support-reports",
      label: `${t("Help & support")} (${supportReports.filter((report) => report.status === "new").length})`,
      children: (
        <Card className="admin-users-card">
          <Alert
            className="mb-4"
            type="warning"
            showIcon
            message={t("Review reports carefully")}
            description={t("Reports are allegations, not proof. Nothing is automatically disabled. Only admins can disable an account, using the People tab after reviewing the information.")}
          />
          <Table
            rowKey="_id"
            dataSource={supportReports}
            columns={supportReportColumns}
            loading={loading}
            pagination={{ pageSize: 8 }}
            scroll={{ x: 1100 }}
          />
        </Card>
      ),
    },
    {
      key: "enquiries",
      label: `${t("Enquiries")} (${inquiries.length})`,
      children: (
        <Card className="admin-users-card">
          <Table
            rowKey="_id"
            dataSource={inquiries}
            columns={inquiryColumns}
            loading={loading}
            pagination={{ pageSize: 8 }}
            scroll={{ x: 850 }}
          />
        </Card>
      ),
    },
    {
      key: "bookings",
      label: `${t("Bookings")} (${bookingRequests.length})`,
      children: (
        <Card className="admin-users-card">
          <Alert
            className="mb-4"
            type="warning"
            showIcon
            message={t("Demo booking payments only")}
            description={t("These records simulate a ₹500 booking token for testing. No real payment has been processed.")}
          />
          <Table
            rowKey="_id"
            dataSource={bookingRequests}
            columns={bookingColumns}
            loading={loading}
            pagination={{ pageSize: 8 }}
            scroll={{ x: 900 }}
          />
        </Card>
      ),
    },
    {
      key: "reviews",
      label: `${t("Reviews")} (${reviews.length})`,
      children: (
        <Card className="admin-users-card">
          <Table
            rowKey="_id"
            dataSource={reviews}
            columns={reviewColumns}
            loading={loading}
            pagination={{ pageSize: 8 }}
            scroll={{ x: 800 }}
          />
        </Card>
      ),
    },
  ];

  return (
    <main className="user-dashboard">
      <div className="app-page-title">
        <h1>{t("Marketplace control room")}</h1>
        <p>{t("Manage listings and accounts, and review owner profiles.")}</p>
      </div>

      {overview && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 admin-stats-grid">
          {[
            ["People", overview.totalUsers],
            ["Owners", overview.owners],
            ["Listings", overview.totalListings],
            ["Enquiries", overview.totalInquiries],
            ["Reviews", overview.totalReviews],
            ["Renters", overview.renters],
          ].map(([label, value]) => (
            <Card key={label} className="admin-stat-card">
              <span>{label}</span>
              <strong>{Number(value).toLocaleString("en-IN")}</strong>
            </Card>
          ))}
        </div>
      )}

      <section className="dashboard-subsection admin-management">
        <div className="dashboard-section-heading">
          <div>
            <h2>{t("Manage the marketplace")}</h2>
            <p>{t("Each change is saved immediately. Removing a listing also removes its enquiries and reviews.")}</p>
          </div>
          <Button onClick={loadDashboard} loading={loading}>{t("Refresh")}</Button>
        </div>
        <Tabs items={tabs} />
      </section>

      <Modal
        title={`Private owner ID · ${identityDocumentPreviewOwner}`}
        open={Boolean(identityDocumentPreviewUrl)}
        onCancel={closeIdentityDocument}
        footer={null}
        destroyOnHidden
        width={720}
      >
        {identityDocumentPreviewUrl && (
          <img
            src={identityDocumentPreviewUrl}
            alt="Government ID submitted by the owner"
            className="mx-auto max-h-[70vh] max-w-full object-contain"
          />
        )}
      </Modal>

      {overview?.popularCities?.length > 0 && (
        <section className="dashboard-subsection">
          <h2>{t("Popular cities")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {overview.popularCities.map((city) => (
              <Card key={city.city} className="city-stat-card">
                <strong>{city.city}</strong>
                <span>{city.listings} available</span>
                <span>Avg rent ₹ {Number(city.averageRent).toLocaleString("en-IN")}</span>
              </Card>
            ))}
          </div>
        </section>
      )}
    </main>
  );
};

export default AdminDashboard;
