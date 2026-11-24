import { Layout, Button } from "antd";
import { ArrowLeftOutlined, HomeOutlined } from "@ant-design/icons";
import { Link, useLocation } from "react-router-dom";
import { LanguageSelector } from "../context/LanguageContext";
import { useLanguage } from "../context/LanguageContextCore";

const { Header, Footer, Content } = Layout;

const Homelayout = ({ children }) => {
  const { t } = useLanguage();
  const location = useLocation();
  const isHomePage = location.pathname === "/";

  return (
    <Layout className="min-h-screen bg-slate-50/70 flex flex-col">
      {/* Frosted Glass Sticky Header */}
      <Header className="!sticky !top-0 !z-50 !h-18 !bg-white/85 !backdrop-blur-md !border-b !border-slate-200/80 !px-4 sm:!px-8 lg:!px-12 flex items-center justify-between transition-all">
        {/* Brand Identity */}
        <Link
          to="/"
          className="group flex items-center gap-3 no-underline focus:outline-none"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-teal-800 text-base font-extrabold text-white shadow-sm shadow-teal-700/20 transition-transform duration-200 group-hover:scale-105">
            W
          </span>
          <div className="flex flex-col leading-none">
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Where<span className="text-teal-700"> Is My Room</span>
            </span>
          </div>
        </Link>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 sm:gap-4">
          <LanguageSelector />

          {!isHomePage && (
            <Link to="/">
              <Button
                type="primary"
                icon={<ArrowLeftOutlined />}
                className="!h-9 !rounded-xl !bg-teal-700 hover:!bg-teal-800 !border-none !px-4 !text-sm !font-medium !shadow-sm !shadow-teal-700/15 flex items-center"
              >
                <span className="hidden sm:inline">{t("Back to home")}</span>
                <span className="sm:hidden">{t("Home")}</span>
              </Button>
            </Link>
          )}
        </div>
      </Header>

      {/* Main Content Area with Max-Width Container */}
      <Content className="flex-1 w-full">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-10 lg:px-12">
          {children}
        </div>
      </Content>

      {/* Clean, Balanced Footer */}
      <Footer className="!border-t !border-slate-200/80 !bg-white !px-4 sm:!px-8 lg:!px-12 !py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-sm text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2 font-medium text-slate-700">
            <HomeOutlined className="text-teal-700" />
            <span>Where Is My Room</span>
            <span className="text-slate-300">·</span>
            <span className="font-normal text-slate-500">
              {t("Find your next place with confidence.")}
            </span>
          </div>

          <div className="text-xs text-slate-400">
            © {new Date().getFullYear()} Where Is My Room
          </div>
        </div>
      </Footer>
    </Layout>
  );
};

export default Homelayout;