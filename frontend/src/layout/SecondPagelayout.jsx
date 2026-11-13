import { Layout, Button } from "antd";
import { Link } from "react-router-dom";
import { LanguageSelector } from "../context/LanguageContext";
import { useLanguage } from "../context/LanguageContextCore";

const { Header, Footer, Content } = Layout;

const SecondPagelayout   = ({ children }) => {
  const { t } = useLanguage();
  return (
    <Layout className="min-h-screen">
           <Header className="landing-header shadow-sm px-6 md:px-12 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-3 no-underline">
            <span className="app-brand-mark">W</span>
            <span className="text-lg font-bold tracking-tight text-slate-800">
              Where<span className="text-teal-700"> Is My Room</span>
            </span>
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <LanguageSelector />
          <Link to="/">
            <Button type="primary" className="!rounded-xl !px-5 !font-semibold">
              {t("Back to home")}
            </Button>
          </Link>
        </div>
      </Header>

      <Content
        style={{
          width: "100%",
          padding: "clamp(16px, 4vw, 48px)",
          minHeight: "calc(100vh - 72px)",
        }}
      >
        {children}
      </Content>

      <Footer className="!border-t !border-slate-200 !bg-white !px-6 !py-6 text-center !text-sm !text-slate-500">
        Where Is My Room · {t("Find your next place with confidence.")}
      </Footer>
    </Layout>
  );
};

export default SecondPagelayout;
