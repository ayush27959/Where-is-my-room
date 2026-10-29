import React from 'react';
import { Button, Result } from 'antd';
import { Link } from 'react-router-dom';
import { useLanguage } from "../../context/LanguageContextCore";

const PageNotFound = () => {
  const { t } = useLanguage();
  return (
    <Result
      status="404"
      title="404"
      subTitle={t("Sorry, the page you visited does not exist.")}
      extra={<Link to="/">{t("Back Home")}</Link>}
    />
  );
};
export default PageNotFound;