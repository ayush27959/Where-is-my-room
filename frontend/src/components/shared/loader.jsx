import { Spin } from "antd";
import { HomeOutlined } from "@ant-design/icons";
import "./Loader.css";

const Loader = () => {
  return (
    <div className="app-loader">
      <div className="loader-content">
        <div className="loader-logo">
          <HomeOutlined />
        </div>

        <h2 className="loader-title">Where Is My Room</h2>
        <p className="loader-subtitle">Finding the right place for you...</p>

        <Spin size="large" />

        <span className="loader-bottom-text">Please wait a moment</span>
      </div>
    </div>
  );
};

export default Loader;