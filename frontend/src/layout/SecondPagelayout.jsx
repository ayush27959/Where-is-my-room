import { Layout, Button } from "antd";
import { ArrowLeftOutlined, CompassOutlined } from "@ant-design/icons";
import { Link } from "react-router-dom";
import { LanguageSelector } from "../context/LanguageContext";
import { useLanguage } from "../context/LanguageContextCore";

const { Header, Footer, Content } = Layout;

const SecondPagelayout = ({ children, title, subtitle }) => {
  const { t } = useLanguage();

  return (
    <Layout className="min-h-screen bg-slate-50/80 flex flex-col">
      {/* Frosted Sticky Header */}
      <Header className="!sticky !top-0 !z-50 !h-16 !bg-white/85 !backdrop-blur-md !border-b !border-slate-200/80 !px-4 sm:!px-8 lg:!px-12 flex items-center justify-between transition-all">
        {/* Brand Identity */}
        <Link
          to="/"
          className="group flex items-center gap-3 no-underline focus:outline-none"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-teal-800 text-sm font-extrabold text-white shadow-sm shadow-teal-700/20 transition-transform duration-200 group-hover:scale-105">
            W
          </span>
          <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
            Where<span className="text-teal-700"> Is My Room</span>
          </span>
        </Link>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          <LanguageSelector />

          <Link to="/">
            <Button
              type="default"
              icon={<ArrowLeftOutlined className="text-teal-700" />}
              className="!h-9 !rounded-xl !border-slate-200 !bg-white hover:!border-teal-600 hover:!bg-teal-50/50 hover:!text-teal-800 !px-3.5 sm:!px-4 !text-sm !font-medium !text-slate-700 !shadow-2xs flex items-center transition-colors"
            >
              <span className="hidden sm:inline">{t("Back to home")}</span>
              <span className="sm:hidden">{t("Home")}</span>
            </Button>
          </Link>
        </div>
      </Header>

      {/* Optional Page Header Strip when title/subtitle are passed */}
      {(title || subtitle) && (
        <div className="border-b border-slate-200/70 bg-white/70">
          <div className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-8 lg:px-12">
            {title && (
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                {title}
              </h1>
            )}
            {subtitle && (
              <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
            )}
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <Content className="flex-1 w-full">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
          {children}
        </div>
      </Content>

      {/* Compact Footer */}
      <Footer className="!border-t !border-slate-200/80 !bg-white !px-4 sm:!px-8 lg:!px-12 !py-5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 text-xs sm:text-sm text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2 text-slate-600">
            <CompassOutlined className="text-teal-700" />
            <span className="font-medium">Where Is My Room</span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-500">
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

export default SecondPagelayout;