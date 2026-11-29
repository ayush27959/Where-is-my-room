import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Drawer, Input, InputNumber, Select, Spin, message } from "antd";
import {
  AimOutlined,
  ArrowRightOutlined,
  DashboardOutlined,
  DownloadOutlined,
  EnvironmentOutlined,
  HomeOutlined,
  LoginOutlined,
  MenuOutlined,
  PlusCircleOutlined,
  SearchOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { Link, useNavigate } from "react-router-dom";
import ListingCard from "./ListingCard";
import SupportReportForm from "./SupportReportForm";
import http, { resolveMediaUrl } from "../../utils/http";
import { LanguageSelector } from "../../context/LanguageContext";
import { useLanguage } from "../../context/LanguageContextCore";

const readUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("userInfo") || "null");
  } catch {
    return null;
  }
};

const postalCodePageSize = 48;

const hasCoordinates = (filters) =>
  filters.latitude !== undefined && filters.longitude !== undefined;

const isPostalCodeSearch = (filters) =>
  typeof filters.postalCode === "string" &&
  /^\d{6}$/.test(filters.postalCode) &&
  !hasCoordinates(filters);

const isPagedSearch = (filters) =>
  isPostalCodeSearch(filters) || hasCoordinates(filters);

const createSearchParams = (filters, page = 1) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, value);
    }
  });
  if (isPagedSearch(filters)) {
    params.set("limit", String(postalCodePageSize));
    params.set("page", String(page));
  }
  return params.toString();
};

const SearchPage = () => {
  const [filters, setFilters] = useState({
    q: "",
    type: undefined,
    maxRent: undefined,
    postalCode: "",
  });
  const [properties, setProperties] = useState([]);
  const [heroImage, setHeroImage] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [detectedLocation, setDetectedLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState("checking");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { t } = useLanguage();
  const user = readUser();
  const requestId = useRef(0);
  const loadingRequest = useRef(false);
  const activeFilters = useRef({});
  const postalCodePagesLoaded = useRef(1);
  const userInteracted = useRef(false);
  const autoLocationRequested = useRef(false);

  const loadProperties = useCallback(
    async (nextFilters = {}, { quiet = false } = {}) => {
      if (quiet && loadingRequest.current) return;
      const currentRequest = ++requestId.current;
      if (!quiet) activeFilters.current = nextFilters;
      try {
        if (!quiet) {
          loadingRequest.current = true;
          setLoading(true);
          postalCodePagesLoaded.current = 1;
        }
        const pagedSearch = isPagedSearch(nextFilters);
        const { data } = await http.get(
          `/api/properties?${createSearchParams(nextFilters)}`
        );
        const firstPageProperties = Array.isArray(data?.data) ? data.data : [];
        const totalCount = Number.isFinite(Number(data?.total))
          ? Number(data.total)
          : firstPageProperties.length;
        const pagesToLoad = pagedSearch
          ? Math.min(
              quiet ? postalCodePagesLoaded.current : 1,
              Math.max(1, Math.ceil(totalCount / postalCodePageSize))
            )
          : 1;
        const additionalPages = await Promise.all(
          Array.from({ length: pagesToLoad - 1 }, (_, index) =>
            http.get(
              `/api/properties?${createSearchParams(nextFilters, index + 2)}`
            )
          )
        );
        const propertyImage = Array.isArray(data?.data)
          ? data.data.find((property) => property.images?.[0])?.images[0]
          : "";
        if (propertyImage) setHeroImage(resolveMediaUrl(propertyImage));
        if (currentRequest !== requestId.current) return;

        const nextProperties = [
          ...firstPageProperties,
          ...additionalPages.flatMap((page) =>
            Array.isArray(page.data?.data) ? page.data.data : []
          ),
        ];
        setProperties(nextProperties);
        setTotal(totalCount);
        postalCodePagesLoaded.current = pagesToLoad;
      } catch (error) {
        if (currentRequest === requestId.current) {
          if (quiet) {
            console.error("Availability refresh failed:", error);
          } else {
            message.error(
              error.response?.data?.message || "Could not load available places"
            );
          }
        }
      } finally {
        if (currentRequest === requestId.current && !quiet) {
          loadingRequest.current = false;
          setLoading(false);
        }
      }
    },
    []
  );

  const loadMorePostalCodeResults = async () => {
    const searchSnapshot = activeFilters.current;
    if (
      !isPagedSearch(searchSnapshot) ||
      searchSnapshot !== filters ||
      properties.length >= total ||
      loadingMore
    ) {
      return;
    }

    const currentRequest = requestId.current;
    const nextPage = postalCodePagesLoaded.current + 1;
    setLoadingMore(true);
    try {
      const { data } = await http.get(
        `/api/properties?${createSearchParams(searchSnapshot, nextPage)}`
      );
      if (
        currentRequest !== requestId.current ||
        searchSnapshot !== activeFilters.current
      ) {
        return;
      }

      const moreProperties = Array.isArray(data?.data) ? data.data : [];
      if (Number.isFinite(Number(data?.total))) {
        setTotal(Number(data.total));
      }
      setProperties((current) => {
        const knownIds = new Set(current.map((property) => property._id));
        return [
          ...current,
          ...moreProperties.filter((property) => !knownIds.has(property._id)),
        ];
      });
      postalCodePagesLoaded.current = nextPage;
    } catch (error) {
      if (currentRequest === requestId.current) {
        message.error(
          error.response?.data?.message || "Could not load more rooms for this PIN code"
        );
      }
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        loadProperties(activeFilters.current, { quiet: true });
      }
    };
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadProperties(activeFilters.current, { quiet: true });
      }
    }, 15000);

    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadProperties]);

  const searchNearMe = useCallback(
    ({ automatic = false } = {}) => {
      if (!navigator.geolocation) {
        setLocationStatus("unavailable");
        if (!automatic) {
          message.error("Location is not available in this browser");
        }
        return;
      }

      setLocationStatus("checking");
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          const location = {
            latitude: coords.latitude,
            longitude: coords.longitude,
          };
          setDetectedLocation(location);

          if (automatic && userInteracted.current) {
            setLocationStatus("available");
            return;
          }

          let postalCode = "";
          if (!automatic) {
            try {
              const { data } = await http.get("/api/location/pincode", {
                params: location,
              });
              postalCode = data.pincode || "";
            } catch (error) {
              if (error.response?.status !== 404) {
                message.warning(
                  error.response?.data?.message ||
                    "Could not find a PIN code for your location. Searching nearby places only."
                );
              }
            }
          }
          setLocationStatus("located");
          const nextFilters = {
            ...filters,
            q: "",
            postalCode,
            ...location,
            radiusKm: 10,
          };
          setFilters(nextFilters);
          loadProperties(nextFilters);
        },
        (error) => {
          setLocationStatus(
            error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"
          );
          if (!automatic) {
            message.error(
              error.code === error.PERMISSION_DENIED
                ? "Allow location access in your browser to find nearby places"
                : "Could not get your location. Try entering a city or PIN code instead."
            );
          }
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 }
      );
    },
    [filters, loadProperties]
  );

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

  const resultsTitle =
    locationStatus === "located"
      ? t("Nearest places near you")
      : filters.postalCode && hasCoordinates(filters)
      ? `${t("Places in PIN code")} ${filters.postalCode} ${t("and nearby")}`
      : filters.postalCode
      ? `${t("Places near PIN code")} ${filters.postalCode}`
      : filters.q.trim()
      ? `${t("Places matching")} "${filters.q.trim()}"`
      : t("Places to call home");

  const statusBadgeStyle = {
    checking: "border-teal-400/25 bg-teal-950/50 text-teal-100",
    located: "border-emerald-400/30 bg-emerald-950/60 text-emerald-200",
    available: "border-teal-400/25 bg-teal-950/50 text-teal-100",
    denied: "border-amber-400/30 bg-amber-950/50 text-amber-200",
    unavailable: "border-amber-400/30 bg-amber-950/50 text-amber-200",
  }[locationStatus];

  return (
    <div className="min-h-screen bg-slate-50/80 flex flex-col">
      {/* Frosted Sticky Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8 lg:px-12">
          {/* Brand */}
          <Link
            to="/"
            className="group flex items-center gap-2.5 no-underline focus:outline-none"
          >
            <span className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-teal-800 text-sm sm:text-base font-extrabold text-white shadow-sm shadow-teal-700/20 transition-transform duration-200 group-hover:scale-105">
              W
            </span>
            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
              Where<span className="text-teal-700"> Is My Room</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            className="hidden items-center gap-5 md:flex lg:gap-6"
            aria-label={t("Main navigation")}
          >
            <Link
              to="/"
              className="text-sm font-medium text-slate-600 transition-colors hover:text-teal-700"
            >
              {t("Find a place")}
            </Link>

            <LanguageSelector />

            {user ? (
              <Button
                type="primary"
                icon={<DashboardOutlined />}
                onClick={() => navigate(user?.role === "admin" ? "/admin" : "/app")}
                className="!h-9 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !px-4 !text-sm !font-semibold !shadow-sm !shadow-teal-700/20"
              >
                {t("My dashboard")}
              </Button>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/signup"
                  className="text-sm font-medium text-slate-600 transition-colors hover:text-teal-700"
                >
                  {t("Join as renter")}
                </Link>
                <Link
                  to="/login"
                  className="text-sm font-semibold text-slate-800 transition-colors hover:text-teal-700"
                >
                  {t("Sign in")}
                </Link>
                <Button
                  type="primary"
                  onClick={() => navigate("/signup?role=owner")}
                  className="!h-9 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !px-4 !text-sm !font-semibold !shadow-sm !shadow-teal-700/20"
                >
                  {t("List your place")}
                </Button>
              </div>
            )}
          </nav>

          {/* Mobile Controls */}
          <div className="flex items-center gap-2 md:hidden">
            <LanguageSelector />
            <Button
              type="text"
              aria-label={t("Open menu")}
              icon={<MenuOutlined className="text-lg text-slate-700" />}
              onClick={() => setMobileMenuOpen(true)}
              className="!flex !h-9 !w-9 !items-center !justify-center !rounded-xl !border !border-slate-200 !bg-white"
            />
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <Drawer
        title={
          <span className="text-base font-bold text-slate-900">
            Where<span className="text-teal-700"> Is My Room</span>
          </span>
        }
        placement="right"
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        width={290}
      >
        <div className="flex flex-col gap-2.5">
          <Button
            type="text"
            block
            icon={<SearchOutlined className="text-teal-700" />}
            onClick={() => {
              setMobileMenuOpen(false);
              navigate("/");
            }}
            className="!h-11 !justify-start !rounded-xl !text-sm !font-medium !text-slate-700"
          >
            {t("Find a place")}
          </Button>

          {user ? (
            <Button
              type="primary"
              block
              icon={<DashboardOutlined />}
              onClick={() => {
                setMobileMenuOpen(false);
                navigate(user?.role === "admin" ? "/admin" : "/app");
              }}
              className="!mt-2 !h-11 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !font-semibold"
            >
              {t("My dashboard")}
            </Button>
          ) : (
            <>
              <Button
                type="text"
                block
                icon={<UserAddOutlined className="text-teal-700" />}
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/signup");
                }}
                className="!h-11 !justify-start !rounded-xl !text-sm !font-medium !text-slate-700"
              >
                {t("Join as renter")}
              </Button>

              <Button
                block
                icon={<LoginOutlined />}
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/login");
                }}
                className="!mt-2 !h-11 !rounded-xl !border-slate-200 !font-semibold !text-slate-800"
              >
                {t("Sign in")}
              </Button>

              <Button
                type="primary"
                block
                icon={<PlusCircleOutlined />}
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/signup?role=owner");
                }}
                className="!h-11 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !font-semibold"
              >
                {t("List your place")}
              </Button>
            </>
          )}
        </div>
      </Drawer>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-900 via-teal-950 to-slate-950 text-white">
        {/* Decorative Ambient Glow */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-400/15 blur-3xl sm:h-96 sm:w-96" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl sm:h-96 sm:w-96" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12 lg:px-12 lg:py-14">
          {/* Top Copy & Optional Featured Photo */}
          <div
            className={`grid grid-cols-1 items-center gap-6 lg:gap-10 ${
              heroImage ? "lg:grid-cols-12" : ""
            }`}
          >
            <div className={heroImage ? "lg:col-span-7" : "max-w-3xl"}>
              <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/25 bg-teal-400/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-teal-200">
                <EnvironmentOutlined />
                <span>{t("A better place to land")}</span>
              </span>

              <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
                {t("Find a place that feels like")}{" "}
                <em className="not-italic text-teal-300">{t("yours.")}</em>
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-teal-100/85 sm:mt-4 sm:text-base lg:text-lg">
                {t(
                  "Explore rooms, PGs, and flats near the places that matter to you."
                )}
              </p>
              <Button
                type="default"
                icon={<DownloadOutlined />}
                href="/downloads/where-is-my-room.apk"
                download="where-is-my-room.apk"
                className="!mt-5 !h-10 !rounded-xl !border-white/30 !bg-white/10 !font-semibold !text-white hover:!border-white/50 hover:!bg-white/20"
              >
                {t("Download Android app")}
              </Button>
            </div>

            {heroImage && (
              <div className="lg:col-span-5">
                <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-white/5 p-2 shadow-2xl backdrop-blur-xs">
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-slate-800">
                    <img
                      src={heroImage}
                      alt={t("A room available to rent")}
                      className="h-full w-full object-cover"
                      onError={() => setHeroImage("")}
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent p-3.5 sm:p-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300 backdrop-blur-xs">
                          <HomeOutlined />
                        </span>
                        <div className="min-w-0">
                          <strong className="block truncate text-xs font-semibold text-white sm:text-sm">
                            {t("Rooms, PGs & flats in one place")}
                          </strong>
                          <span className="block truncate text-[11px] text-slate-300 sm:text-xs">
                            {t("Search by location, type, and budget.")}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Responsive Search Filter Bar */}
          <form
            onSubmit={submitSearch}
            className="mt-7 rounded-2xl border border-white/15 bg-white p-3.5 text-slate-800 shadow-2xl shadow-slate-950/30 sm:mt-9 sm:rounded-3xl sm:p-4 lg:p-5"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end lg:gap-3">
              {/* City / Locality */}
              <label className="block sm:col-span-2 lg:col-span-3">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  {t("City or locality")}
                </span>
                <Input
                  value={filters.q}
                  onChange={(event) => handleFilter("q", event.target.value)}
                  placeholder={t("Try Mathura, Vrindavan...")}
                  prefix={<SearchOutlined className="text-slate-400" />}
                  allowClear
                  size="large"
                  className="!h-11 !rounded-xl !text-base sm:!text-sm"
                />
              </label>

              {/* PIN Code */}
              <label className="block lg:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  {t("PIN code")}
                </span>
                <Input
                  value={filters.postalCode}
                  onChange={(event) =>
                    handleFilter(
                      "postalCode",
                      event.target.value.replace(/\D/g, "").slice(0, 6)
                    )
                  }
                  placeholder={t("6-digit PIN")}
                  inputMode="numeric"
                  maxLength={6}
                  size="large"
                  className="!h-11 !rounded-xl !text-base sm:!text-sm"
                />
              </label>

              {/* Property Type */}
              <label className="block lg:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  {t("Looking for")}
                </span>
                <Select
                  value={filters.type}
                  onChange={(value) => handleFilter("type", value)}
                  placeholder={t("Any type")}
                  allowClear
                  size="large"
                  className="!h-11 !w-full [&_.ant-select-selector]:!rounded-xl"
                  options={[
                    { label: "PG", value: "PG" },
                    { label: t("Private room"), value: "Room" },
                    { label: t("Flat"), value: "Flat" },
                  ]}
                />
              </label>

              {/* Max Rent */}
              <label className="block sm:col-span-2 lg:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  {t("Max. monthly rent")}
                </span>
                <InputNumber
                  value={filters.maxRent}
                  onChange={(value) => handleFilter("maxRent", value)}
                  min={0}
                  step={1000}
                  size="large"
                  placeholder={t("Any budget")}
                  className="!h-11 !w-full !rounded-xl [&_.ant-input-number-input]:!h-11 [&_.ant-input-number-input]:!text-base sm:[&_.ant-input-number-input]:!text-sm"
                  formatter={(value) =>
                    value
                      ? `₹ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                      : ""
                  }
                  parser={(value) => (value || "").replace(/[₹,\s]/g, "")}
                />
              </label>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 gap-2 pt-1 sm:col-span-2 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-1 xl:grid-cols-2 lg:pt-0">
                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<SearchOutlined />}
                  loading={loading}
                  className="!h-11 !w-full !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !px-3 !text-xs sm:!text-sm !font-semibold !shadow-sm !shadow-teal-700/20"
                >
                  {t("Search places")}
                </Button>

                <Button
                  htmlType="button"
                  icon={<AimOutlined className="text-teal-700" />}
                  loading={locationStatus === "checking"}
                  onClick={() => {
                    userInteracted.current = true;
                    searchNearMe();
                  }}
                  className="!h-11 !w-full !rounded-xl !border-slate-200 !bg-slate-50 hover:!border-teal-600 hover:!bg-teal-50/60 hover:!text-teal-800 !px-3 !text-xs sm:!text-sm !font-semibold !text-slate-700"
                >
                  {t("Find near me")}
                </Button>
              </div>
            </div>
          </form>

          {/* Location Status Banner */}
          {locationStatus !== "idle" && (
            <div
              className={`mt-4 inline-flex max-w-full items-start sm:items-center gap-2 rounded-xl border px-3.5 py-2 text-xs leading-relaxed ${statusBadgeStyle}`}
              role="status"
              aria-live="polite"
            >
              <EnvironmentOutlined className="mt-0.5 shrink-0 sm:mt-0" />
              <span>
                {locationStatus === "checking" &&
                  t(
                    "Finding your location… you can deny permission and search by city instead."
                  )}
                {locationStatus === "located" &&
                  detectedLocation &&
                  (filters.postalCode
                    ? `${t("PIN code")} ${filters.postalCode}. ${t(
                        "Showing listings in this PIN code and within 10 km."
                      )}`
                    : t("Showing nearby places within 10 km."))}
                {locationStatus === "available" &&
                  detectedLocation &&
                  `${t("Location found near")} ${detectedLocation.latitude.toFixed(
                    2
                  )}°, ${detectedLocation.longitude.toFixed(2)}°. ${t(
                    "Tap “Find near me” to search around you."
                  )}`}
                {locationStatus === "denied" &&
                  t(
                    "Location permission is off. Allow it in your browser or search by city or PIN code."
                  )}
                {locationStatus === "unavailable" &&
                  t(
                    "We couldn’t get your location. Search by city or PIN code, or try “Find near me” again."
                  )}
              </span>
            </div>
          )}

          {/* Quick City Chips */}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-teal-100/80">
            <span className="font-medium">{t("Popular nearby:")}</span>
            {["Mathura", "Vrindavan", "Govardhan"].map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => selectCity(city)}
                className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white transition-colors hover:border-teal-300/50 hover:bg-teal-500/25 focus:outline-none"
              >
                {city}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Results Section */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-8 sm:py-10 lg:px-12">
        <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
              {t("Your next chapter starts here")}
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {resultsTitle}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">
              {total} {t(total === 1 ? "listing" : "listings")} {t("available")}
            </p>
          </div>

          <Link
            to="/signup?role=owner"
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-teal-200/80 bg-teal-50/70 px-3.5 py-2 text-xs font-medium text-teal-900 transition-colors hover:border-teal-600/40 hover:bg-teal-100/70 sm:self-auto sm:text-sm"
          >
            <span>{t("Have a place to list?")}</span>
            <strong className="inline-flex items-center gap-1 font-bold text-teal-700">
              {t("Post it free")} <ArrowRightOutlined className="text-xs" />
            </strong>
          </Link>
        </div>

        {loading ? (
          <div className="flex min-h-[260px] items-center justify-center rounded-3xl border border-slate-200/70 bg-white">
            <Spin size="large" />
          </div>
        ) : Array.isArray(properties) && properties.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {properties.map((property) =>
              property ? (
                <ListingCard key={property._id} property={property} />
              ) : null
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white px-5 py-12 text-center shadow-2xs sm:py-16">
            <img
              src="/room-placeholder.svg"
              alt=""
              className="h-24 w-24 rounded-2xl object-cover opacity-80 sm:h-28 sm:w-28"
            />
            <h3 className="mt-4 text-lg font-bold text-slate-900 sm:text-xl">
              {t(
                locationStatus === "located"
                  ? "No nearby places found yet"
                  : "No places match those filters yet"
              )}
            </h3>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
              {locationStatus === "located"
                ? t(
                    "Nearby search needs listings with GPS locations. Try a city or PIN code, or ask an owner to add a location to their listing."
                  )
                : t(
                    "Try another city or clear a filter to see more available rooms and flats."
                  )}
            </p>
            <Button
              type="primary"
              className="!mt-5 !h-10 !rounded-xl !border-none !bg-teal-700 hover:!bg-teal-800 !px-5 !font-semibold"
              onClick={() => {
                const cleared = {
                  q: "",
                  type: undefined,
                  maxRent: undefined,
                  postalCode: "",
                };
                userInteracted.current = true;
                setDetectedLocation(null);
                setLocationStatus("idle");
                setFilters(cleared);
                loadProperties(cleared);
              }}
            >
              {t("Clear filters")}
            </Button>
          </div>
        )}
        {!loading &&
          isPagedSearch(activeFilters.current) &&
          activeFilters.current === filters &&
          properties.length < total && (
            <div className="mt-6 flex flex-col items-center gap-2">
              <Button
                loading={loadingMore}
                onClick={loadMorePostalCodeResults}
                className="!h-11 !rounded-xl !px-6 !font-semibold"
              >
                {t(
                  hasCoordinates(activeFilters.current)
                    ? "Show more nearby places"
                    : "Show more rooms for this PIN"
                )}
              </Button>
              <span className="text-xs text-slate-500">
                {t("Showing")} {properties.length} {t("of")} {total}
              </span>
            </div>
          )}
      </main>

      {/* Support Report Section */}
      <section
        className="mx-auto w-full max-w-7xl px-4 pb-4 sm:px-8 sm:pb-5 lg:px-12"
        aria-labelledby="help-support-heading"
      >
        <SupportReportForm compact />
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white px-4 py-6 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 text-xs text-slate-500 sm:flex-row sm:text-sm">
          <div className="flex items-center gap-2 font-medium text-slate-700">
            <HomeOutlined className="text-teal-700" />
            <span>Where Is My Room</span>
            <span className="text-slate-300">·</span>
            <span className="font-normal text-slate-500">
              {t("your next place with confidence.")}
            </span>
          </div>
          <div className="text-xs text-slate-400">
            © {new Date().getFullYear()} Where Is My Room
          </div>
        </div>
      </footer>
    </div>
  );
};

export default SearchPage;