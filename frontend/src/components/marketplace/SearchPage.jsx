import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Input, InputNumber, Select, Spin, message } from "antd";
import { AimOutlined, EnvironmentOutlined, SearchOutlined } from "@ant-design/icons";
import { Link, useNavigate } from "react-router-dom";
import ListingCard from "./ListingCard";
import SupportReportForm from "./SupportReportForm";
import http from "../../utils/http";
import { LanguageSelector } from "../../context/LanguageContext";
import { useLanguage } from "../../context/LanguageContextCore";

const readUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("userInfo") || "null");
  } catch {
    return null;
  }
};

const SearchPage = () => {
  const [filters, setFilters] = useState({
    q: "",
    type: undefined,
    maxRent: undefined,
    postalCode: "",
  });
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [detectedLocation, setDetectedLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState("checking");
  const navigate = useNavigate();
  const { t } = useLanguage();
  const user = readUser();
  const requestId = useRef(0);
  const loadingRequest = useRef(false);
  const activeFilters = useRef({});
  const userInteracted = useRef(false);
  const autoLocationRequested = useRef(false);

  const loadProperties = useCallback(async (nextFilters = {}, { quiet = false } = {}) => {
    if (quiet && loadingRequest.current) return;
    const currentRequest = ++requestId.current;
    if (!quiet) activeFilters.current = nextFilters;
    try {
      if (!quiet) {
        loadingRequest.current = true;
        setLoading(true);
      }
      const params = new URLSearchParams();
      Object.entries(nextFilters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") params.set(key, value);
      });
      const { data } = await http.get(`/api/properties?${params.toString()}`);
      if (currentRequest !== requestId.current) return;

      const nextProperties = Array.isArray(data?.data) ? data.data : [];
      setProperties(nextProperties);
      setTotal(Number.isFinite(Number(data?.total)) ? Number(data.total) : nextProperties.length);
    } catch (error) {
      if (currentRequest === requestId.current) {
        if (quiet) {
          console.error("Availability refresh failed:", error);
        } else {
          message.error(error.response?.data?.message || "Could not load available places");
        }
      }
    } finally {
      if (currentRequest === requestId.current && !quiet) {
        loadingRequest.current = false;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") loadProperties(activeFilters.current, { quiet: true });
    };
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") loadProperties(activeFilters.current, { quiet: true });
    }, 15000);

    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadProperties]);

  const searchNearMe = useCallback(({ automatic = false } = {}) => {
    if (!navigator.geolocation) {
      setLocationStatus("unavailable");
      if (!automatic) message.error("Location is not available in this browser");
      return;
    }

    setLocationStatus("checking");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const location = {
          latitude: coords.latitude,
          longitude: coords.longitude,
        };
        setDetectedLocation(location);

        if (automatic && userInteracted.current) {
          setLocationStatus("available");
          return;
        }

        setLocationStatus("located");
        const nextFilters = {
          ...filters,
          q: "",
          postalCode: "",
          ...location,
          radiusKm: 10,
        };
        setFilters(nextFilters);
        loadProperties(nextFilters);
      },
      (error) => {
        setLocationStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
        if (!automatic) {
          message.error(error.code === error.PERMISSION_DENIED
            ? "Allow location access in your browser to find nearby places"
            : "Could not get your location. Try entering a city or PIN code instead.");
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 },
    );
  }, [filters, loadProperties]);

  const submitSearch = (event) => {
    event.preventDefault();
    if (filters.postalCode && !/^\d{6}$/.test(filters.postalCode)) {
      message.warning("Enter all 6 digits of the PIN code");
      return;
    }
    userInteracted.current = true;
    loadProperties(filters);
  };

  const handleFilter = (key, value) => {
    userInteracted.current = true;
    if (key === "q" || key === "postalCode") {
      setDetectedLocation(null);
      setLocationStatus("idle");
      setFilters((current) => {
        const next = { ...current, [key]: value };
        delete next.latitude;
        delete next.longitude;
        delete next.radiusKm;
        return next;
      });
      return;
    }
    setFilters((current) => ({ ...current, [key]: value }));
  };

  useEffect(() => {
    if (autoLocationRequested.current) return;
    autoLocationRequested.current = true;
    searchNearMe({ automatic: true });
  }, [searchNearMe]);

  const selectCity = (city) => {
    userInteracted.current = true;
    setDetectedLocation(null);
    setLocationStatus("idle");
    const nextFilters = {
      ...filters,
      q: city,
      latitude: undefined,
      longitude: undefined,
      radiusKm: undefined,
    };
    setFilters(nextFilters);
    loadProperties(nextFilters);
  };

  return (
    <div className="marketplace">
      <header className="marketplace-header">
        <Link to="/" className="marketplace-brand">
          <span className="app-brand-mark">W</span>
          <span>Where Is My Room</span>
        </Link>
        <nav className="marketplace-nav" aria-label={t("Main navigation")}>
          <Link to="/">{t("Find a place")}</Link>
          <LanguageSelector />
          {user ? (
            <Button onClick={() => navigate("/app")}>{t("My dashboard")}</Button>
          ) : (
            <>
              <Link to="/signup">{t("Join as renter")}</Link>
              <Link to="/login">{t("Sign in")}</Link>
              <Button type="primary" onClick={() => navigate("/signup?role=owner")}>{t("List your place")}</Button>
            </>
          )}
        </nav>
      </header>

      <section className="marketplace-hero">
        <div className="marketplace-hero-content">
          <span className="eyebrow"><EnvironmentOutlined /> {t("A better place to land")}</span>
          <h1>{t("Find a place that feels like")} <em>{t("yours.")}</em></h1>
          <p>{t("Explore rooms, PGs, and flats near the places that matter to you.")}</p>
          <form className="property-search" onSubmit={submitSearch}>
            <label className="search-field search-location">
              <span>{t("City or locality")}</span>
              <Input
                value={filters.q}
                onChange={(event) => handleFilter("q", event.target.value)}
                placeholder={t("Try Mathura, Vrindavan...")}
                prefix={<SearchOutlined />}
                allowClear
              />
            </label>
            <label className="search-field">
              <span>{t("PIN code")}</span>
              <Input
                value={filters.postalCode}
                onChange={(event) => handleFilter("postalCode", event.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder={t("6-digit PIN")}
                inputMode="numeric"
                maxLength={6}
              />
            </label>
            <label className="search-field">
              <span>{t("Looking for")}</span>
              <Select
                value={filters.type}
                onChange={(value) => handleFilter("type", value)}
                placeholder={t("Any type")}
                allowClear
                options={[
                  { label: "PG", value: "PG" },
                  { label: t("Private room"), value: "Room" },
                  { label: t("Flat"), value: "Flat" },
                ]}
              />
            </label>
            <label className="search-field">
              <span>{t("Max. monthly rent")}</span>
              <InputNumber
                value={filters.maxRent}
                onChange={(value) => handleFilter("maxRent", value)}
                min={0}
                step={1000}
                placeholder={t("Any budget")}
                formatter={(value) => value ? `₹ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : ""}
                parser={(value) => (value || "").replace(/[₹,\s]/g, "")}
              />
            </label>
            <Button type="primary" htmlType="submit" icon={<SearchOutlined />} loading={loading}>
              {t("Search places")}
            </Button>
            <Button
              className="nearby-search-button"
              htmlType="button"
              icon={<AimOutlined />}
              loading={locationStatus === "checking"}
              onClick={() => {
                userInteracted.current = true;
                searchNearMe();
              }}
            >
              {t("Find near me")}
            </Button>
          </form>
          {locationStatus !== "idle" && (
            <div className={`location-status location-status-${locationStatus}`} role="status" aria-live="polite">
              <EnvironmentOutlined />
              {locationStatus === "checking" && t("Finding your location… you can deny permission and search by city instead.")}
              {locationStatus === "located" && detectedLocation &&
                `${t("Your approximate location:")} ${detectedLocation.latitude.toFixed(2)}°, ${detectedLocation.longitude.toFixed(2)}° · ${t("searching within 10 km.")}`}
              {locationStatus === "available" && detectedLocation &&
                `${t("Location found near")} ${detectedLocation.latitude.toFixed(2)}°, ${detectedLocation.longitude.toFixed(2)}°. ${t("Tap “Find near me” to search around you.")}`}
              {locationStatus === "denied" && t("Location permission is off. Allow it in your browser or search by city or PIN code.")}
              {locationStatus === "unavailable" && t("We couldn’t get your location. Search by city or PIN code, or try “Find near me” again.")}
            </div>
          )}
          <div className="hero-quick-searches">
            <span>{t("Popular nearby:")}</span>
            {["Mathura", "Vrindavan", "Govardhan"].map((city) => (
              <Button
                key={city}
                size="small"
                onClick={() => selectCity(city)}
              >
                {city}
              </Button>
            ))}
          </div>
        </div>
      </section>

      <main className="marketplace-results">
        <div className="results-heading">
          <div>
            <span className="eyebrow">{t("Your next chapter starts here")}</span>
            <h2>{t("Places to call home")}</h2>
            <p>{total} {t(total === 1 ? "listing" : "listings")} {t("available")}</p>
          </div>
          <Link to="/signup?role=owner" className="owner-cta">{t("Have a place to list?")} <strong>{t("Post it free →")}</strong></Link>
        </div>

        {loading ? (
          <div className="marketplace-loading"><Spin size="large" /></div>
        ) : Array.isArray(properties) && properties.length > 0 ? (
          <div className="listing-grid">
            {properties.map((property) => property ? <ListingCard key={property._id} property={property} /> : null)}
          </div>
        ) : (
          <div className="empty-listings">
            <img src="/room-placeholder.svg" alt="" />
            <h3>{t(locationStatus === "located" ? "No nearby places found yet" : "No places match those filters yet")}</h3>
            <p>
              {locationStatus === "located"
                ? t("Nearby search needs listings with GPS locations. Try a city or PIN code, or ask an owner to add a location to their listing.")
                : t("Try another city or clear a filter to see more available rooms and flats.")}
            </p>
            <Button onClick={() => {
              const cleared = { q: "", type: undefined, maxRent: undefined, postalCode: "" };
              userInteracted.current = true;
              setDetectedLocation(null);
              setLocationStatus("idle");
              setFilters(cleared);
              loadProperties(cleared);
            }}>
              {t("Clear filters")}
            </Button>
          </div>
        )}
      </main>

      <section className="marketplace-results" aria-labelledby="help-support-heading">
        <SupportReportForm />
      </section>

      <footer className="marketplace-footer">Where Is My Room · {t("your next place with confidence.")}</footer>
    </div>
  );
};

export default SearchPage;