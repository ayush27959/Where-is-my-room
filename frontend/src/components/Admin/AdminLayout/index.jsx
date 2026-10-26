import { useState } from "react";
import { Button, Layout, Menu, message } from "antd";
import { LoginOutlined, MenuOutlined, SafetyCertificateOutlined, SearchOutlined } from "@ant-design/icons";
import { Outlet, useNavigate } from "react-router-dom";
import http from "../../../utils/http";

const { Sider, Header, Content } = Layout;

const AdminLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const logout = async () => {
    try {
      setLoading(true);
      await http.get("/api/user/logout");
      sessionStorage.removeItem("userInfo");
      navigate("/");
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to sign out");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout className="app-shell !min-h-screen">
      <Sider className="app-sidebar" collapsible collapsed={collapsed} onCollapse={setCollapsed}>
        <div className="flex items-center justify-center gap-3 px-3 py-5">
          <div className="app-brand-mark">W</div>
          {!collapsed && <span className="app-brand">Room Admin</span>}
        </div>
        <Menu
          selectedKeys={["/admin"]}
          items={[
            { key: "/admin", icon: <SafetyCertificateOutlined />, label: "Verification" },
            { key: "/", icon: <SearchOutlined />, label: "Browse listings" },
          ]}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header className="app-topbar flex items-center justify-between">
          <Button icon={<MenuOutlined />} aria-label="Toggle navigation" onClick={() => setCollapsed((value) => !value)} />
          <Button icon={<LoginOutlined />} onClick={logout} loading={loading}>Sign out</Button>
        </Header>
        <Content className="app-content"><Outlet /></Content>
      </Layout>
    </Layout>
  );
};

export default AdminLayout;
