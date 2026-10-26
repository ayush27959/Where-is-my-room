import { useState } from "react";
import { Button, Layout, Menu, message } from "antd";
import { HomeOutlined, LoginOutlined, MenuOutlined, SearchOutlined } from "@ant-design/icons";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import http from "../../../utils/http";

const { Sider, Header, Content } = Layout;

const UserLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  let user = null;
  try {
    user = JSON.parse(sessionStorage.getItem("userInfo") || "null");
  } catch {
    user = null;
  }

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

  const items = [
    { key: "/app", icon: <HomeOutlined />, label: user?.role === "owner" ? "My listings" : "My dashboard" },
    { key: "/", icon: <SearchOutlined />, label: "Find a place" },
  ];

  return (
    <Layout className="app-shell !min-h-screen">
      <Sider className="app-sidebar" collapsible collapsed={collapsed} onCollapse={setCollapsed}>
        <div className="flex items-center justify-center gap-3 px-3 py-5">
          <div className="app-brand-mark">W</div>
          {!collapsed && <span className="app-brand">Where Is My Room</span>}
        </div>
        <Menu
          selectedKeys={[pathname]}
          items={items}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header className="app-topbar flex items-center justify-between">
          <Button icon={<MenuOutlined />} aria-label="Toggle navigation" onClick={() => setCollapsed((value) => !value)} />
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-500 sm:block">{user?.fullname}</span>
            <Button icon={<LoginOutlined />} onClick={logout} loading={loading}>Sign out</Button>
          </div>
        </Header>
        <Content className="app-content"><Outlet /></Content>
      </Layout>
    </Layout>
  );
};

export default UserLayout;
