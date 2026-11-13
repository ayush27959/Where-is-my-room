import { useState } from "react";
import { Button, Layout, Menu, message } from "antd";
import {
  CustomerServiceOutlined,
  HomeOutlined,
  IdcardOutlined,
  LoginOutlined,
  MenuOutlined,
  PlusCircleOutlined,
  SearchOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import http from "../../../utils/http";
import { LanguageSelector } from "../../../context/LanguageContext";
import { useLanguage } from "../../../context/LanguageContextCore";

const { Sider, Header, Content } = Layout;

const UserLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useLanguage();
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

  const items = user?.role === "owner"
    ? [
      { key: "/app", icon: <HomeOutlined />, label: t("My listings") },
      { key: "/app/account", icon: <UserOutlined />, label: t("Account") },
      { key: "/app/add-room", icon: <PlusCircleOutlined />, label: t("Add room") },
      { key: "/app/support", icon: <CustomerServiceOutlined />, label: t("Help & support") },
      { key: "/", icon: <SearchOutlined />, label: t("Find a place") },
    ]
    : [
      { key: "/app", icon: <IdcardOutlined />, label: t("My dashboard") },
      { key: "/", icon: <SearchOutlined />, label: t("Find a place") },
    ];
  const selectedKey = items.some((item) => item.key === pathname) ? pathname : "/app";

  return (
    <Layout className="app-shell !min-h-screen">
      <Sider className="app-sidebar" collapsible collapsed={collapsed} onCollapse={setCollapsed}>
        <div className="flex items-center justify-center gap-3 px-3 py-5">
          <div className="app-brand-mark">W</div>
          {!collapsed && <span className="app-brand">Where Is My Room</span>}
        </div>
        <Menu
          selectedKeys={[selectedKey]}
          aria-label={t("Main navigation")}
          items={items}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <nav className="app-bottom-nav" aria-label={t("Main navigation")}>
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            className={selectedKey === item.key ? "app-bottom-nav-item is-selected" : "app-bottom-nav-item"}
            aria-current={selectedKey === item.key ? "page" : undefined}
            onClick={() => navigate(item.key)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <Layout>
        <Header className="app-topbar flex items-center justify-between">
          <Button className="app-nav-toggle" icon={<MenuOutlined />} aria-label={t("Toggle navigation")} onClick={() => setCollapsed((value) => !value)} />
          <div className="flex items-center gap-3">
            <LanguageSelector />
            <span className="hidden text-sm text-slate-500 sm:block">{user?.fullname}</span>
            <Button icon={<LoginOutlined />} onClick={logout} loading={loading}>{t("Sign out")}</Button>
          </div>
        </Header>
        <Content className="app-content"><Outlet /></Content>
      </Layout>
    </Layout>
  );
};

export default UserLayout;
