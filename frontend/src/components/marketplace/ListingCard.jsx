import { useState } from "react";
import { Button, Card, Tag, message } from "antd";
import { EnvironmentOutlined, HeartFilled, HeartOutlined, HomeOutlined } from "@ant-design/icons";
import { Link } from "react-router-dom";
import http from "../../utils/http";
import { useLanguage } from "../../context/LanguageContextCore";

const ListingCard = ({ property, initiallySaved = false, onSavedChange }) => {
  const [saved, setSaved] = useState(initiallySaved);
  const [saving, setSaving] = useState(false);
  const { t } = useLanguage();

  const toggleSaved = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!sessionStorage.getItem("userInfo")) {
      message.info(t("Sign in to save listings"));
      return;
    }

    try {
      setSaving(true);
      const { data } = await http.put(`/api/user/favorites/${property._id}`);
      setSaved(data.isFavorite);
      onSavedChange?.(property._id, data.isFavorite);
    } catch (error) {
      message.error(error.response?.data?.message || "Unable to save this listing");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="listing-card" cover={
      <Link to={`/properties/${property._id}`} className="listing-image-wrap">
        <img
          src={property.images?.[0] || "/room-placeholder.svg"}
          alt={property.title}
          className="listing-image"
          onError={(event) => { event.currentTarget.src = "/room-placeholder.svg"; }}
        />
        <Tag className="listing-type">{t(property.propertyType)}</Tag>
        {property.isDemo && <Tag color="blue" className="listing-sample">Sample</Tag>}
      </Link>
    }>
      <div className="listing-card-heading">
        <div>
          <p className="listing-location">
            <EnvironmentOutlined /> {property.locality}, {property.city}
            {property.postalCode ? ` · ${property.postalCode}` : ""}
          </p>
          <Link to={`/properties/${property._id}`} className="listing-title">{property.title}</Link>
        </div>
        <Button
          type="text"
          aria-label={t(saved ? "Remove from saved listings" : "Save listing")}
          icon={saved ? <HeartFilled className="text-rose-500" /> : <HeartOutlined />}
          loading={saving}
          onClick={toggleSaved}
        />
      </div>
      <div className="listing-card-footer">
        <div>
          <strong>₹ {Number(property.monthlyRent).toLocaleString("en-IN")}</strong>
          <span>{t(" / month")}</span>
        </div>
        <span><HomeOutlined /> {t(property.furnishing || "Furnished")}</span>
        {Number.isFinite(property.distanceKm) && <span>{property.distanceKm} km {t("away")}</span>}
      </div>
    </Card>
  );
};

export default ListingCard;
