import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Popconfirm, Select, Space, Table, Tag, Tabs, message } from "antd";
import {
  DeleteOutlined,
  StopOutlined,
} from "@ant-design/icons";
import http from "../../utils/http";

const AdminDashboard = () => {
  const [properties, setProperties] = useState([]);
  const [users, setUsers] = useState([]);
  const [ownerVerificationRequests, setOwnerVerificationRequests] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [bookingRequests, setBookingRequests] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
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
      const [propertyList, userList, inquiryList, reviewList, stats, verificationList, bookingList] = await Promise.all([
        http.get("/api/admin/properties"),
        http.get("/api/user/get"),
        http.get("/api/admin/inquiries"),
        http.get("/api/admin/reviews"),
        http.get("/api/admin/overview"),
        http.get("/api/admin/owner-verification"),
        http.get("/api/bookings/admin"),
      ]);
      setProperties(propertyList.data);
      setUsers(userList.data);
      setInquiries(inquiryList.data);
      setReviews(reviewList.data);
      setOverview(stats.data);
      setOwnerVerificationRequests(verificationList.data);
      setBookingRequests(bookingList.data);
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to load admin dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const performAction = async (request, successText) => {
    try {
      await request();
      message.success(successText);
      await loadDashboard();
    } catch (error) {
      message.error(error.response?.data?.message || "Could not complete that admin action");
    }
  };

  const propertyColumns = [
    {
      title: "Listing",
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
      title: "Owner",
      render: (_, property) => property.ownerId?.fullname || "Demo listing",
    },
    {
      title: "Rent",
      dataIndex: "monthlyRent",
      render: (rent) => `₹${Number(rent).toLocaleString("en-IN")} / mo`,
    },
    {
      title: "Availability",
      dataIndex: "status",
      render: (status, property) => (
        <Select
          size="small"
          value={status}
          aria-label={`Set listing availability for ${property.title}`}
          options={["Available", "Rented"].map((value) => ({ value, label: value }))}
          onChange={(value) => performAction(
            () => http.patch(`/api/admin/properties/${property._id}`, { status: value }),
            "Listing availability updated",
          )}
        />
      ),
    },
    {
      title: "Actions",
      render: (_, property) => (
        <Space wrap>
          <Popconfirm
            title="Remove this listing?"
            description="Related enquiries, reviews, and saved references will also be removed."
            onConfirm={() => performAction(
              () => http.delete(`/api/admin/properties/${property._id}`),
              "Listing and related data removed",
            )}
            okText="Remove"
            cancelText="Keep"
          >
            <Button size="small" danger icon={<DeleteOutlined />}>Remove</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const userColumns = [
    { title: "Name", dataIndex: "fullname" },
    { title: "Email", dataIndex: "email" },
    {
      title: "Role",
      dataIndex: "role",
      render: (role, user) => (
        <Select
          size="small"
          value={role}
          aria-label={`Change role for ${user.fullname}`}
          disabled={String(user._id) === String(currentAdminId)}
          options={["tenant", "owner", "admin"].map((value) => ({ value, label: value }))}
          onChange={(value) => performAction(
            () => http.put(`/api/user/role/${user._id}`, { role: value }),
            "Account role updated",
          )}
        />
      ),
    },
    {
      title: "Account",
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
    { title: "Owner", dataIndex: "fullname" },
    { title: "Contact", render: (_, owner) => <>{owner.email}<br />{owner.mobile}</> },
    {
      title: "Request status",
      dataIndex: "ownerVerificationStatus",
      render: (status) => (
        <Tag color={{ pending: "processing", approved: "success", rejected: "error" }[status] || "default"}>
          {status === "approved" ? "Admin reviewed" : status === "pending" ? "Pending review" : "Review needed"}
        </Tag>
      ),
    },
    {
      title: "Requested",
      dataIndex: "createdAt",
      render: (date) => new Date(date).toLocaleDateString(),
    },
    {
      title: "Actions",
      render: (_, owner) => (
        <Space wrap>
          <Popconfirm
            title="Approve this owner profile?"
            description="Only approve after checking the owner through your separate, secure process. This app has not checked Aadhaar or a selfie."
            onConfirm={() => performAction(
              () => http.patch(`/api/admin/owner-verification/${owner._id}`, { status: "approved" }),
              "Owner profile marked as reviewed",
            )}
            okText="Approve"
            cancelText="Cancel"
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

  const inquiryColumns = [
    { title: "Renter", render: (_, inquiry) => inquiry.requesterId?.fullname || "Unknown renter" },
    {
      title: "Listing",
      render: (_, inquiry) => inquiry.propertyId
        ? `${inquiry.propertyId.title} · ${inquiry.propertyId.city}`
        : "Listing removed",
    },
    {
      title: "Message",
      dataIndex: "message",
      render: (text) => <span className="admin-table-message">{text}</span>,
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (status, inquiry) => (
        <Select
          size="small"
          value={status}
          aria-label="Update enquiry status"
          options={["New", "Responded", "Accepted", "Declined"].map((value) => ({ value, label: value }))}
          onChange={(value) => performAction(
            () => http.patch(`/api/admin/inquiries/${inquiry._id}`, { status: value }),
            "Enquiry status updated",
          )}
        />
      ),
    },
    {
      title: "Action",
      render: (_, inquiry) => (
        <Popconfirm
          title="Remove this enquiry?"
          onConfirm={() => performAction(
            () => http.delete(`/api/admin/inquiries/${inquiry._id}`),
            "Enquiry removed",
          )}
          okText="Remove"
          cancelText="Keep"
        >
          <Button size="small" danger icon={<DeleteOutlined />} aria-label="Remove enquiry" />
        </Popconfirm>
      ),
    },
  ];

  const bookingColumns = [
    {
      title: "Listing",
      render: (_, booking) => booking.propertyId
        ? `${booking.propertyId.title} · ${booking.propertyId.city}`
        : "Listing removed",
    },
    { title: "Renter", render: (_, booking) => booking.requesterId?.fullname || "Unknown renter" },
    { title: "Owner", render: (_, booking) => booking.ownerId?.fullname || "Unknown owner" },
    {
      title: "Status",
      dataIndex: "status",
      render: (status) => (
        <Tag color={status === "Pending" ? "blue" : status === "Accepted" ? "success" : "default"}>
          {status}
        </Tag>
      ),
    },
    {
      title: "Payment",
      render: (_, booking) => `₹${booking.payment?.amount || 0} demo · ${booking.payment?.method || "unknown"}`,
    },
    {
      title: "Notice",
      render: () => <Tag color="gold">No money collected</Tag>,
    },
  ];

  const reviewColumns = [
    { title: "Renter", render: (_, review) => review.reviewerId?.fullname || "Unknown renter" },
    {
      title: "Listing",
      render: (_, review) => review.propertyId
        ? `${review.propertyId.title} · ${review.propertyId.city}`
        : "Listing removed",
    },
    { title: "Rating", dataIndex: "rating", render: (rating) => `${rating} / 5` },
    { title: "Review", dataIndex: "comment", render: (comment) => <span className="admin-table-message">{comment}</span> },
    {
      title: "Action",
      render: (_, review) => (
        <Popconfirm
          title="Remove this review?"
          onConfirm={() => performAction(
            () => http.delete(`/api/admin/reviews/${review._id}`),
            "Review removed",
          )}
          okText="Remove"
          cancelText="Keep"
        >
          <Button size="small" danger icon={<DeleteOutlined />} aria-label="Remove review" />
        </Popconfirm>
      ),
    },
  ];

  const tabs = [
    {
      key: "listings",
      label: `Listings (${properties.length})`,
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
      label: `People (${users.length})`,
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
      label: `Owner review (${ownerVerificationRequests.filter((owner) => owner.ownerVerificationStatus === "pending").length})`,
      children: (
        <Card className="admin-users-card">
          <Alert
            className="mb-4"
            type="warning"
            showIcon
            message="Manual owner-profile review only"
            description="No Aadhaar or selfie files are collected or checked by this app. Approve only after using a separate, secure verification process."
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
      key: "enquiries",
      label: `Enquiries (${inquiries.length})`,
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
      label: `Bookings (${bookingRequests.length})`,
      children: (
        <Card className="admin-users-card">
          <Alert
            className="mb-4"
            type="warning"
            showIcon
            message="Demo booking payments only"
            description="These records simulate a ₹500 booking token for testing. No real payment has been processed."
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
      label: `Reviews (${reviews.length})`,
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
        <h1>Marketplace control room</h1>
        <p>Manage listings and accounts, and review owner profiles.</p>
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
            <h2>Manage the marketplace</h2>
            <p>Each change is saved immediately. Removing a listing also removes its enquiries and reviews.</p>
          </div>
          <Button onClick={loadDashboard} loading={loading}>Refresh</Button>
        </div>
        <Tabs items={tabs} />
      </section>

      {overview?.popularCities?.length > 0 && (
        <section className="dashboard-subsection">
          <h2>Popular cities</h2>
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
