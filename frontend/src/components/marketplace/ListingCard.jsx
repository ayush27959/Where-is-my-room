import { useState } from "react";
import { Button, message } from "antd";
import {
  AimOutlined,
  EnvironmentOutlined,
  HeartFilled,
  HeartOutlined,
  HomeOutlined,
} from "@ant-design/icons";
import { Link, useNavigate } from "react-router-dom";
import http, { resolveMediaUrl } from "../../utils/http";
import { useLanguage } from "../../context/LanguageContextCore";

const ListingCard = ({ property, initiallySaved = false, onSavedChange }) => {
  const [saved, setSaved] = useState(initiallySaved);
  const [saving, setSaving] = useState(false);
  const { t } = useLanguage();
  const navigate = useNavigate();

  const openProperty = (event) => {
    let user;
    try {
      user = JSON.parse(sessionStorage.getItem("userInfo") || "null");
    } catch {
      user = null;
    }

    if (user?.id) return;
    event.preventDefault();
    navigate("/login", {
      state: { from: `/properties/${property._id}?book=1` },
    });
  };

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
      message.error(
        error.response?.data?.message || "Unable to save this listing"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-teal-600/40 hover:shadow-lg hover:shadow-slate-900/5">
      {/* Responsive Image Cover */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <Link
          to={`/properties/${property._id}`}
          onClick={openProperty}
          className="block h-full w-full focus:outline-none"
        >
          <img
            src={resolveMediaUrl(property.images?.[0]) || "/room-placeholder.svg"}
            alt={property.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            onError={(event) => {
              event.currentTarget.src = "/room-placeholder.svg";
            }}
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-900/45 to-transparent" />
        </Link>

        {/* Top-Left Badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          {property.propertyType && (
            <span className="rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-800 shadow-xs backdrop-blur-xs">
              {t(property.propertyType)}
            </span>
          )}
          {property.isDemo && (
            <span className="rounded-lg bg-sky-600/95 px-2 py-1 text-[11px] font-semibold text-white shadow-xs">
              Sample
            </span>
          )}
        </div>

        {/* Top-Right Touch-Friendly Save Button */}
        <Button
          type="text"
          shape="circle"
          aria-label={t(saved ? "Remove from saved listings" : "Save listing")}
          icon={
            saved ? (
              <HeartFilled className="text-base text-rose-500" />
            ) : (
              <HeartOutlined className="text-base text-slate-700" />
            )
          }
          loading={saving}
          onClick={toggleSaved}
          className="!absolute !right-3 !top-3 !flex !h-9 !w-9 !items-center !justify-center !rounded-full !border !border-white/60 !bg-white/90 !shadow-sm !backdrop-blur-xs transition-transform hover:!scale-105 hover:!bg-white"
        />

        {/* Bottom-Left Distance Pill (if available) */}
        {Number.isFinite(property.distanceKm) && (
          <div className="pointer-events-none absolute bottom-2.5 left-3 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
            <AimOutlined className="text-teal-300" />
            <span>
              {property.distanceKm} km {t("away")}
            </span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          {/* Location */}
          <p className="flex items-center gap-1.5 truncate text-xs font-medium text-slate-500">
            <EnvironmentOutlined className="shrink-0 text-teal-700" />
            <span className="truncate">
              {property.locality}, {property.city}
              {property.postalCode ? ` · ${property.postalCode}` : ""}
            </span>
          </p>

          {/* Title */}
          <Link
            to={`/properties/${property._id}`}
            onClick={openProperty}
            className="mt-1.5 line-clamp-2 block text-base font-bold leading-snug text-slate-900 transition-colors hover:text-teal-700 sm:text-[17px]"
          >
            {property.title}
          </Link>
        </div>

        {/* Footer: Rent & Furnishing */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex items-baseline gap-1">
            <strong className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
              ₹{Number(property.monthlyRent).toLocaleString("en-IN")}
            </strong>
            <span className="text-xs font-medium text-slate-500">
              {t(" / month")}
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100/90 px-2.5 py-1 text-xs font-medium text-slate-700">
            <HomeOutlined className="text-teal-700" />
            <span>{t(property.furnishing || "Furnished")}</span>
          </span>
        </div>
      </div>
    </article>
  );
};

export default ListingCard;