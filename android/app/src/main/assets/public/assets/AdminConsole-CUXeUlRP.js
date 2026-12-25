import { r as __toESM } from "./rolldown-runtime-nwr4M8im.js";
import { a as CartesianGrid, i as Area, l as require_react, n as YAxis, o as Tooltip, r as XAxis, s as ResponsiveContainer, t as AreaChart } from "./charts-vendor-m2t8yCsf.js";
import { A as LogOut, E as Package, I as Image, J as Database, M as LoaderCircle, O as Menu, P as KeyRound, S as RefreshCw, V as FileSearch, _ as ShieldCheck, a as Users, b as Save, c as UserCog, ct as BellRing, d as Trash2, dt as Activity, f as Square, g as SlidersHorizontal, i as Wallet, k as Mail, l as UserCheck, m as Sparkles, n as X, nt as CircleAlert, ot as ChartColumn, p as SquareCheckBig, q as Download, s as UserPlus, t as Zap, tt as CircleCheck, ut as ArrowLeft, v as Search, x as RotateCcw, z as Gauge } from "./icons-vendor-CyiyARPW.js";
import { a as formatNaira, i as formatDateTime, l as showToast, n as apiRequest, r as downloadAuthenticatedFile, t as BrandMark } from "./index-3xTrnPzv.js";
import { r as StatusText, t as NotificationBellMenu } from "./NotificationBellMenu-Bz5-Ztuf.js";
import { t as require_jsx_runtime } from "./react-vendor-BiK9FxCO.js";
// src/components/Megadata4uAdminPanel.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var EMPTY_PRICING = {
	dataGlobalMarkupKobo: 0,
	dataGlobalPercent: 0,
	airtimePercent: 0,
	cableGlobalFeeKobo: 0,
	electricityFeeKobo: 0,
	examGlobalMarkupKobo: 0,
	dataPlanOverrides: {},
	cablePlanOverrides: {},
	examPriceOverrides: {},
	updatedAt: null
};
function formatNairaFromKobo(kobo) {
	const num = Number(kobo) / 100;
	if (!Number.isFinite(num)) return "—";
	return `₦${num.toLocaleString("en-NG", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	})}`;
}
function formatProviderNaira(amount) {
	const num = Number(amount ?? 0);
	if (!Number.isFinite(num)) return "—";
	return `₦${num.toLocaleString("en-NG", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	})}`;
}
function koboToInput(kobo) {
	return (Math.round(kobo) / 100).toString();
}
function parseNairaToKobo(raw) {
	const cleaned = raw.trim().replace(/,/g, "");
	if (!cleaned) return null;
	const num = Number(cleaned);
	if (!Number.isFinite(num) || num < 1) return null;
	return Math.round(num * 100);
}
function providerKoboOf(plan) {
	if (typeof plan.priceKobo === "number" && plan.priceKobo > 0) return plan.priceKobo;
	const n = Number(plan.plan_amount ?? 0);
	return Number.isFinite(n) ? Math.round(n * 100) : 0;
}
var Megadata4uAdminPanel = () => {
	const [status, setStatus] = import_react.useState(null);
	const [account, setAccount] = import_react.useState(null);
	const [catalog, setCatalog] = import_react.useState(null);
	const [networkFilter, setNetworkFilter] = import_react.useState("MTN");
	const [showAllPlans, setShowAllPlans] = import_react.useState(false);
	const [historyType, setHistoryType] = import_react.useState("topup");
	const [history, setHistory] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(false);
	const [savingPricing, setSavingPricing] = import_react.useState(false);
	const [historyLoading, setHistoryLoading] = import_react.useState(false);
	const [error, setError] = import_react.useState("");
	const [historyError, setHistoryError] = import_react.useState("");
	const [checkedAt, setCheckedAt] = import_react.useState("");
	const [pricingDraft, setPricingDraft] = import_react.useState(EMPTY_PRICING);
	const [dataMarkupNaira, setDataMarkupNaira] = import_react.useState("0");
	const [dataPercentInput, setDataPercentInput] = import_react.useState("0");
	const [airtimePercentInput, setAirtimePercentInput] = import_react.useState("0");
	const [cableFeeNaira, setCableFeeNaira] = import_react.useState("0");
	const [electricityFeeNaira, setElectricityFeeNaira] = import_react.useState("0");
	const [examMarkupNaira, setExamMarkupNaira] = import_react.useState("0");
	const [dirtyPricing, setDirtyPricing] = import_react.useState(false);
	const [alertEnabled, setAlertEnabled] = import_react.useState(true);
	const [alertThresholdNaira, setAlertThresholdNaira] = import_react.useState("5000");
	const [alertEmail, setAlertEmail] = import_react.useState("");
	const [alertCooldownMinutes, setAlertCooldownMinutes] = import_react.useState("60");
	const [alertLastSentAt, setAlertLastSentAt] = import_react.useState(null);
	const [alertLastBalance, setAlertLastBalance] = import_react.useState(null);
	const [mailStatus, setMailStatus] = import_react.useState(null);
	const [savingAlert, setSavingAlert] = import_react.useState(false);
	const [testingAlert, setTestingAlert] = import_react.useState(false);
	const hydratePricing = import_react.useCallback((cfg) => {
		setPricingDraft(cfg);
		setDataMarkupNaira(koboToInput(cfg.dataGlobalMarkupKobo));
		setDataPercentInput(String(cfg.dataGlobalPercent));
		setAirtimePercentInput(String(cfg.airtimePercent));
		setCableFeeNaira(koboToInput(cfg.cableGlobalFeeKobo));
		setElectricityFeeNaira(koboToInput(cfg.electricityFeeKobo));
		setExamMarkupNaira(koboToInput(cfg.examGlobalMarkupKobo));
		setDirtyPricing(false);
	}, []);
	const loadStatusAndCatalog = import_react.useCallback(async (forceRefresh = false) => {
		setLoading(true);
		setError("");
		try {
			const [statusRes, pricingRes, alertRes] = await Promise.all([
				apiRequest("/api/admin/megadata4u/status"),
				apiRequest("/api/admin/megadata4u/pricing").catch(() => null),
				apiRequest("/api/admin/megadata4u/low-balance-alert").catch(() => null)
			]);
			setStatus(statusRes);
			if (pricingRes?.pricing) hydratePricing(pricingRes.pricing);
			if (alertRes?.config) {
				setAlertEnabled(alertRes.config.enabled);
				setAlertThresholdNaira(String(alertRes.config.thresholdNaira));
				setAlertEmail(alertRes.config.alertEmail);
				setAlertCooldownMinutes(String(alertRes.config.cooldownMinutes));
				setAlertLastSentAt(alertRes.config.lastAlertSentAt);
				setAlertLastBalance(alertRes.config.lastAlertBalanceNaira);
			}
			if (alertRes?.mail) setMailStatus(alertRes.mail);
			if (statusRes.configured) {
				const catRes = await apiRequest(`/api/admin/megadata4u/catalog${forceRefresh ? "?refresh=1" : ""}`);
				setCatalog(catRes);
				if (catRes.account) setAccount(catRes.account);
				if (catRes.pricing && !pricingRes?.pricing) hydratePricing(catRes.pricing);
				setCheckedAt((/* @__PURE__ */ new Date()).toLocaleString());
			} else {
				setCatalog(null);
				setAccount(null);
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Unable to connect to Virtual Purchases service.";
			setError(msg);
			showToast({
				kind: "error",
				text: msg
			});
		} finally {
			setLoading(false);
		}
	}, [hydratePricing]);
	const loadHistory = import_react.useCallback(async (type) => {
		setHistoryLoading(true);
		setHistoryError("");
		try {
			const res = await apiRequest(`/api/admin/megadata4u/history?type=${encodeURIComponent(type)}`);
			setHistory(res);
		} catch (err) {
			setHistoryError(err instanceof Error ? err.message : "Unable to load history.");
			setHistory(null);
		} finally {
			setHistoryLoading(false);
		}
	}, []);
	import_react.useEffect(() => {
		loadStatusAndCatalog(false);
	}, [loadStatusAndCatalog]);
	import_react.useEffect(() => {
		if (status?.configured) loadHistory(historyType);
	}, [
		historyType,
		loadHistory,
		status?.configured
	]);
	const handleSavePricing = async (overrideDraft) => {
		const base = overrideDraft ?? pricingDraft;
		const payload = {
			dataGlobalMarkupKobo: Math.max(0, Math.round((Number(dataMarkupNaira) || 0) * 100)),
			dataGlobalPercent: Math.min(100, Math.max(-20, Number(dataPercentInput) || 0)),
			airtimePercent: Math.min(50, Math.max(-15, Number(airtimePercentInput) || 0)),
			cableGlobalFeeKobo: Math.max(0, Math.round((Number(cableFeeNaira) || 0) * 100)),
			electricityFeeKobo: Math.max(0, Math.round((Number(electricityFeeNaira) || 0) * 100)),
			examGlobalMarkupKobo: Math.max(0, Math.round((Number(examMarkupNaira) || 0) * 100)),
			dataPlanOverrides: base.dataPlanOverrides,
			cablePlanOverrides: base.cablePlanOverrides,
			examPriceOverrides: base.examPriceOverrides
		};
		setSavingPricing(true);
		try {
			const res = await apiRequest("/api/admin/megadata4u/pricing", {
				method: "PUT",
				body: JSON.stringify(payload)
			});
			hydratePricing(res.pricing);
			showToast({
				kind: "success",
				title: "Pricing Saved",
				text: res.message || "Virtual Purchases prices updated for all customers."
			});
		} catch (err) {
			showToast({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to save pricing."
			});
		} finally {
			setSavingPricing(false);
		}
	};
	const handleSaveAlertSettings = async () => {
		setSavingAlert(true);
		try {
			const res = await apiRequest("/api/admin/megadata4u/low-balance-alert", {
				method: "PUT",
				body: JSON.stringify({
					enabled: alertEnabled,
					thresholdNaira: Math.max(0, Number(alertThresholdNaira) || 0),
					alertEmail: alertEmail.trim(),
					cooldownMinutes: Math.max(5, Math.min(1440, Math.round(Number(alertCooldownMinutes) || 60)))
				})
			});
			setAlertEnabled(res.config.enabled);
			setAlertThresholdNaira(String(res.config.thresholdNaira));
			setAlertEmail(res.config.alertEmail);
			setAlertCooldownMinutes(String(res.config.cooldownMinutes));
			setMailStatus(res.mail);
			showToast({
				kind: "success",
				title: "Alert Settings Saved",
				text: res.message || "Low provider balance warning settings updated."
			});
		} catch (err) {
			showToast({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to save alert settings."
			});
		} finally {
			setSavingAlert(false);
		}
	};
	const handleSendTestAlert = async () => {
		setTestingAlert(true);
		try {
			const res = await apiRequest("/api/admin/megadata4u/low-balance-alert/test", {
				method: "POST",
				body: JSON.stringify({ alertEmail: alertEmail.trim() })
			});
			setMailStatus(res.mail);
			showToast({
				kind: res.delivered ? "success" : "warning",
				title: res.delivered ? "Test Alert Sent" : "Bell Alert Created",
				text: res.message
			});
		} catch (err) {
			showToast({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not send test alert."
			});
		} finally {
			setTestingAlert(false);
		}
	};
	const setItemOverride = (bucket, key, rawNaira) => {
		setDirtyPricing(true);
		setPricingDraft((prev) => {
			const nextBucket = { ...prev[bucket] };
			const kobo = parseNairaToKobo(rawNaira);
			if (kobo === null) delete nextBucket[key];
			else nextBucket[key] = kobo;
			return {
				...prev,
				[bucket]: nextBucket
			};
		});
	};
	const clearItemOverride = (bucket, key) => {
		setDirtyPricing(true);
		setPricingDraft((prev) => {
			const nextBucket = { ...prev[bucket] };
			delete nextBucket[key];
			return {
				...prev,
				[bucket]: nextBucket
			};
		});
	};
	const dataGlobalMarkupKobo = Math.max(0, Math.round((Number(dataMarkupNaira) || 0) * 100));
	const dataGlobalPercent = Math.min(100, Math.max(-20, Number(dataPercentInput) || 0));
	const cableGlobalFeeKobo = Math.max(0, Math.round((Number(cableFeeNaira) || 0) * 100));
	const examGlobalMarkupKobo = Math.max(0, Math.round((Number(examMarkupNaira) || 0) * 100));
	const previewDataPrice = (network, planId, providerKobo) => {
		const key = `${network}:${planId}`;
		const override = pricingDraft.dataPlanOverrides[key];
		if (typeof override === "number" && override > 0) return {
			kobo: override,
			custom: true
		};
		return {
			kobo: Math.max(100, Math.round(providerKobo * (1 + dataGlobalPercent / 100)) + dataGlobalMarkupKobo),
			custom: false
		};
	};
	const previewCablePrice = (cable, planId, providerKobo) => {
		const key = `${cable.toUpperCase() === "STARTIMES" ? "STARTIME" : cable.toUpperCase()}:${planId}`;
		const override = pricingDraft.cablePlanOverrides[key] ?? pricingDraft.cablePlanOverrides[`${cable.toUpperCase()}:${planId}`];
		if (typeof override === "number" && override > 0) return {
			kobo: override,
			custom: true
		};
		return {
			kobo: Math.max(100, providerKobo + cableGlobalFeeKobo),
			custom: false
		};
	};
	const previewExamPrice = (examName, providerKobo) => {
		const key = examName.toUpperCase();
		const override = pricingDraft.examPriceOverrides[key];
		if (typeof override === "number" && override > 0) return {
			kobo: override,
			custom: true
		};
		return {
			kobo: Math.max(100, providerKobo + examGlobalMarkupKobo),
			custom: false
		};
	};
	const activeDataPlans = catalog?.dataPlans?.[networkFilter] || [];
	const visibleDataPlans = showAllPlans ? activeDataPlans : activeDataPlans.slice(0, 25);
	const totalDataPlans = (catalog?.dataPlans.MTN.length || 0) + (catalog?.dataPlans.AIRTEL.length || 0) + (catalog?.dataPlans.GLO.length || 0) + (catalog?.dataPlans["9MOBILE"].length || 0);
	const examEntries = Object.entries(catalog?.examPrices || {});
	const cableEntries = [
		...(catalog?.cablePlans.GOTV || []).map((c) => ({
			...c,
			_bucket: "GOTV"
		})),
		...(catalog?.cablePlans.DSTV || []).map((c) => ({
			...c,
			_bucket: "DSTV"
		})),
		...(catalog?.cablePlans.STARTIMES || []).map((c) => ({
			...c,
			_bucket: "STARTIME"
		}))
	];
	const overrideTotal = Object.keys(pricingDraft.dataPlanOverrides).length + Object.keys(pricingDraft.cablePlanOverrides).length + Object.keys(pricingDraft.examPriceOverrides).length;
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-2xl bg-[#083D1F] p-5 text-white sm:p-7",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-start justify-between gap-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs uppercase tracking-[0.18em] text-emerald-200",
							children: "Catalog & pricing control"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "mt-2 text-2xl font-bold",
							children: "Virtual Purchases"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-2 max-w-2xl text-sm text-emerald-100/85",
							children: "Set global markups, discounts, service fees, or custom selling prices for any data plan, airtime recharge, cable TV package, electricity bill, or exam PIN."
						})
					] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => void handleSavePricing(),
							disabled: savingPricing,
							className: "inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#062D17] hover:bg-emerald-400 disabled:opacity-60",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Save, { className: "h-4 w-4" }), savingPricing ? "Saving…" : dirtyPricing ? "Save Changes" : "Save Pricing"]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => void loadStatusAndCatalog(true),
							disabled: loading,
							className: "inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#083D1F] hover:bg-emerald-50 disabled:opacity-60",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `h-4 w-4 ${loading ? "animate-spin" : ""}` }), " Refresh"]
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-emerald-100/90",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
						className: "inline-flex items-center gap-1.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "h-3.5 w-3.5" }), " Server-enforced customer pricing"]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
						className: "inline-flex items-center gap-1.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-3.5 w-3.5" }),
							" ",
							overrideTotal,
							" custom item price override(s)"
						]
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-slate-200 bg-white p-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 text-xs text-slate-500",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Activity, { className: "h-4 w-4" }), " Connection"]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-3 text-lg font-semibold text-slate-900",
								children: loading ? "Checking…" : account ? "Connected live" : status?.configured ? "Token loaded" : "Not configured"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 text-xs text-slate-500",
								children: checkedAt ? `Checked ${checkedAt}` : status?.keyLast4 ? `Token ••••${status.keyLast4}` : "Add API token in Secrets"
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-slate-200 bg-white p-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 text-xs text-slate-500",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Wallet, { className: "h-4 w-4" }), " Provider wallet"]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-3 font-mono text-lg font-semibold text-slate-900 tabular-nums",
								children: account ? formatProviderNaira(account.accountBalance) : "—"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 text-xs text-slate-500",
								children: account ? `Bonus: ${formatProviderNaira(account.bonusBalance)}` : "Wholesale float balance"
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-slate-200 bg-white p-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 text-xs text-slate-500",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "h-4 w-4" }), " Account tier"]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-3 text-lg font-semibold text-slate-900",
								children: account?.userType || "—"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 truncate text-xs text-slate-500",
								children: account?.username || account?.email || "Waiting for live check"
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-slate-200 bg-white p-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 text-xs text-slate-500",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Database, { className: "h-4 w-4" }), " Live catalog"]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-3 text-lg font-semibold text-slate-900",
								children: catalog ? `${totalDataPlans} plans` : "—"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 text-xs text-slate-500",
								children: catalog ? `${cableEntries.length} cable · ${examEntries.length} exam PINs` : "MTN, Airtel, Glo, 9mobile"
							})
						]
					})
				]
			}),
			error && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				role: "alert",
				className: "flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, { className: "mt-0.5 h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: error })]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-2xl border border-amber-200 bg-amber-50/50 p-5 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-start justify-between gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
							className: "font-display text-base font-bold text-[#083D1F] flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(BellRing, { className: "h-4 w-4 text-amber-700" }), "Low Provider Balance Email Alert"]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 text-xs text-slate-600",
							children: "Automatically notify your email and admin bell whenever provider float drops below your warning amount. Front-end customers never see your provider balance."
						})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "checkbox",
								checked: alertEnabled,
								onChange: (e) => setAlertEnabled(e.target.checked),
								className: "h-4 w-4 rounded accent-[#0D5C2F]"
							}), alertEnabled ? "Alerts Enabled" : "Alerts Paused"]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 gap-4 sm:grid-cols-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1.5 text-xs",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-semibold text-slate-700",
										children: "Warning amount (₦)"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: "0",
										step: "100",
										placeholder: "5000",
										value: alertThresholdNaira,
										onChange: (e) => setAlertThresholdNaira(e.target.value),
										className: "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "block text-[11px] text-slate-500",
										children: "Default: ₦5,000 warning threshold"
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1.5 text-xs sm:col-span-1",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-semibold text-slate-700",
										children: "Recipient email address"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "email",
										placeholder: "you@example.com",
										value: alertEmail,
										onChange: (e) => setAlertEmail(e.target.value),
										className: "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "block text-[11px] text-slate-500",
										children: "Receives private low-balance warnings"
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "space-y-1.5 text-xs",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-semibold text-slate-700",
										children: "Repeat cooldown (minutes)"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: "5",
										max: "1440",
										step: "5",
										value: alertCooldownMinutes,
										onChange: (e) => setAlertCooldownMinutes(e.target.value),
										className: "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "block text-[11px] text-slate-500",
										children: "Avoids repeated emails in short bursts"
									})
								]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-3 pt-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "text-[11px] text-slate-600 space-y-0.5",
							children: [mailStatus && /* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
								"Email delivery:",
								" ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: mailStatus.configured ? "text-emerald-700" : "text-amber-800",
									children: mailStatus.configured ? `Connected (${mailStatus.provider.toUpperCase()})` : "Bell only (SMTP/Resend not configured yet)"
								})
							] }), alertLastSentAt && /* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
								"Last alert sent: ",
								new Date(alertLastSentAt).toLocaleString(),
								alertLastBalance !== null ? ` (at ${formatProviderNaira(alertLastBalance)})` : ""
							] })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => void handleSendTestAlert(),
								disabled: testingAlert || !alertEmail.trim(),
								className: "inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Mail, { className: "h-3.5 w-3.5" }), testingAlert ? "Sending…" : "Send Test Alert"]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => void handleSaveAlertSettings(),
								disabled: savingAlert,
								className: "inline-flex items-center gap-1.5 rounded-lg bg-[#0D5C2F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083D1F] disabled:opacity-60",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Save, { className: "h-3.5 w-3.5" }), savingAlert ? "Saving…" : "Save Alert Settings"]
							})]
						})]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-2xl border border-slate-200 bg-white p-5 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-start justify-between gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
						className: "font-display text-base font-bold text-[#083D1F] flex items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(SlidersHorizontal, { className: "h-4 w-4 text-[#0D5C2F]" }), "Global Markups, Discounts & Service Fees"]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-1 text-xs text-slate-500",
						children: "Applies to every item that does not have an individual custom selling price below."
					})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => void handleSavePricing(),
						disabled: savingPricing,
						className: "inline-flex items-center gap-2 rounded-lg bg-[#0D5C2F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083D1F] disabled:opacity-60",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Save, { className: "h-3.5 w-3.5" }), "Save All Prices"]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "space-y-1.5 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-semibold text-slate-700",
									children: "Data flat markup (₦)"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: "0",
									step: "1",
									value: dataMarkupNaira,
									onChange: (e) => {
										setDataMarkupNaira(e.target.value);
										setDirtyPricing(true);
									},
									className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-[11px] text-slate-400",
									children: "Added to every data plan price"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "space-y-1.5 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-semibold text-slate-700",
									children: "Data % adjustment"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: "-20",
									max: "100",
									step: "0.5",
									value: dataPercentInput,
									onChange: (e) => {
										setDataPercentInput(e.target.value);
										setDirtyPricing(true);
									},
									className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-[11px] text-slate-400",
									children: "Use negative for discount, positive for profit %"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "space-y-1.5 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-semibold text-slate-700",
									children: "Airtime % adjustment"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: "-15",
									max: "50",
									step: "0.5",
									value: airtimePercentInput,
									onChange: (e) => {
										setAirtimePercentInput(e.target.value);
										setDirtyPricing(true);
									},
									className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-[11px] text-slate-400",
									children: "e.g. -2 gives 2% discount · 0 = face value"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "space-y-1.5 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-semibold text-slate-700",
									children: "Cable TV service fee (₦)"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: "0",
									step: "1",
									value: cableFeeNaira,
									onChange: (e) => {
										setCableFeeNaira(e.target.value);
										setDirtyPricing(true);
									},
									className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-[11px] text-slate-400",
									children: "Added to every GOtv, DStv & Startimes package"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "space-y-1.5 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-semibold text-slate-700",
									children: "Electricity service fee (₦)"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: "0",
									step: "1",
									value: electricityFeeNaira,
									onChange: (e) => {
										setElectricityFeeNaira(e.target.value);
										setDirtyPricing(true);
									},
									className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-[11px] text-slate-400",
									children: "Added per prepaid/postpaid bill payment"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
							className: "space-y-1.5 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-semibold text-slate-700",
									children: "Exam PIN markup (₦ per PIN)"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: "0",
									step: "1",
									value: examMarkupNaira,
									onChange: (e) => {
										setExamMarkupNaira(e.target.value);
										setDirtyPricing(true);
									},
									className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-[11px] text-slate-400",
									children: "Added to WAEC, NECO & NABTEB PINs"
								})
							]
						})
					]
				})]
			}),
			catalog && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-slate-200 bg-white p-5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-semibold text-[#083D1F]",
						children: "Data Plan Prices"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "mt-1 text-xs text-slate-500",
						children: [
							"Leave custom price blank to use the global markup, or enter any exact ₦ selling price (",
							totalDataPlans,
							" plans)."
						]
					})] }), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex flex-wrap gap-1.5",
						children: [
							"MTN",
							"AIRTEL",
							"GLO",
							"9MOBILE"
						].map((net) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => {
								setNetworkFilter(net);
								setShowAllPlans(false);
							},
							className: `rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${networkFilter === net ? "bg-[#083D1F] text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`,
							children: [
								net,
								" (",
								catalog.dataPlans[net].length,
								")"
							]
						}, net))
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4 overflow-x-auto",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("table", {
						className: "w-full min-w-[680px] text-left text-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
							className: "border-b text-slate-500",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "py-2 pr-3",
									children: "ID"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "py-2 pr-3",
									children: "Bundle"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "py-2 pr-3",
									children: "Validity"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "py-2 pr-3 text-right",
									children: "Provider Cost"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "py-2 pr-3 text-right",
									children: "Customer Price"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "py-2 pr-3 text-right",
									children: "Profit"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "py-2 text-right",
									children: "Custom Price (₦)"
								})
							]
						}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", { children: visibleDataPlans.map((p) => {
							const idNum = Number(p.id ?? p.dataplan_id ?? 0);
							const key = `${networkFilter}:${idNum}`;
							const costKobo = providerKoboOf(p);
							const preview = previewDataPrice(networkFilter, idNum, costKobo);
							const profitKobo = preview.kobo - costKobo;
							const overrideVal = pricingDraft.dataPlanOverrides[key];
							return /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
								className: "border-b last:border-0 hover:bg-slate-50/70",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-2 pr-3 font-mono text-slate-500",
										children: idNum
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
										className: "py-2 pr-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-medium text-slate-900",
											children: String(p.plan || "—")
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "ml-1.5 text-[11px] text-slate-500",
											children: String(p.plan_type || "")
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-2 pr-3 text-slate-600",
										children: String(p.month_validate || "—")
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-2 pr-3 text-right font-mono text-slate-600 tabular-nums",
										children: formatNairaFromKobo(costKobo)
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-2 pr-3 text-right font-mono font-semibold text-[#083D1F] tabular-nums",
										children: formatNairaFromKobo(preview.kobo)
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
										className: `py-2 pr-3 text-right font-mono font-semibold tabular-nums ${profitKobo >= 0 ? "text-emerald-700" : "text-red-600"}`,
										children: [profitKobo >= 0 ? "+" : "", formatNairaFromKobo(profitKobo)]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-2 text-right",
										children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "inline-flex items-center gap-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: "1",
												step: "1",
												placeholder: koboToInput(preview.kobo),
												value: overrideVal !== void 0 ? koboToInput(overrideVal) : "",
												onChange: (e) => setItemOverride("dataPlanOverrides", key, e.target.value),
												className: `w-24 rounded-lg border px-2 py-1 text-right font-mono text-xs focus:border-[#0D5C2F] focus:outline-none ${preview.custom ? "border-[#0D5C2F] bg-[#EEF6F1] font-semibold" : "border-slate-300"}`
											}), preview.custom && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												title: "Reset to default markup",
												onClick: () => clearItemOverride("dataPlanOverrides", key),
												className: "rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "h-3.5 w-3.5" })
											})]
										})
									})
								]
							}, key);
						}) })]
					}), activeDataPlans.length > 25 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: () => setShowAllPlans((v) => !v),
						className: "mt-3 text-xs font-semibold text-[#0D5C2F] hover:underline",
						children: showAllPlans ? "Show fewer plans" : `Show all ${activeDataPlans.length} ${networkFilter} plans`
					})]
				})]
			}),
			catalog && (examEntries.length > 0 || cableEntries.length > 0) && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "grid grid-cols-1 gap-4 lg:grid-cols-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-xl border border-slate-200 bg-white p-5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-semibold text-[#083D1F]",
							children: "Exam PIN Prices"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-0.5 text-xs text-slate-500",
							children: "Edit selling price per WAEC, NECO, or NABTEB PIN."
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "mt-3 divide-y divide-slate-100",
							children: examEntries.map(([name, info]) => {
								const costKobo = typeof info?.priceKobo === "number" && info.priceKobo > 0 ? info.priceKobo : Math.round(Number(info?.amount ?? 0) * 100);
								const preview = previewExamPrice(name, costKobo);
								const overrideVal = pricingDraft.examPriceOverrides[name.toUpperCase()];
								return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-3 py-3 text-sm",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-semibold text-slate-900",
										children: name
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[11px] text-slate-500",
										children: [
											"Cost ",
											formatNairaFromKobo(costKobo),
											" · Selling ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-semibold text-[#083D1F]",
												children: formatNairaFromKobo(preview.kobo)
											})
										]
									})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "inline-flex items-center gap-1.5",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-xs text-slate-400",
												children: "₦"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: "1",
												step: "1",
												placeholder: koboToInput(preview.kobo),
												value: overrideVal !== void 0 ? koboToInput(overrideVal) : "",
												onChange: (e) => setItemOverride("examPriceOverrides", name.toUpperCase(), e.target.value),
												className: `w-28 rounded-lg border px-2.5 py-1.5 text-right font-mono text-xs focus:border-[#0D5C2F] focus:outline-none ${preview.custom ? "border-[#0D5C2F] bg-[#EEF6F1] font-semibold" : "border-slate-300"}`
											}),
											preview.custom && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												title: "Reset to default markup",
												onClick: () => clearItemOverride("examPriceOverrides", name.toUpperCase()),
												className: "rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "h-3.5 w-3.5" })
											})
										]
									})]
								}, name);
							})
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-xl border border-slate-200 bg-white p-5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-semibold text-[#083D1F]",
							children: "Cable TV Package Prices"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-0.5 text-xs text-slate-500",
							children: "Override any GOtv, DStv, or Startimes package price."
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "mt-3 max-h-80 space-y-2 overflow-y-auto pr-1",
							children: cableEntries.map((c) => {
								const idNum = Number(c.id ?? c.cableplan_id ?? 0);
								const key = `${c._bucket}:${idNum}`;
								const costKobo = providerKoboOf(c);
								const preview = previewCablePrice(c._bucket, idNum, costKobo);
								const overrideVal = pricingDraft.cablePlanOverrides[key];
								return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0 flex-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "truncate font-semibold text-slate-900",
											children: String(c.package || "Package")
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-slate-500",
											children: [
												String(c.cable || c._bucket),
												" · Cost ",
												formatNairaFromKobo(costKobo),
												" · Sell ",
												formatNairaFromKobo(preview.kobo)
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "inline-flex items-center gap-1.5",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-slate-400",
												children: "₦"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "number",
												min: "1",
												step: "1",
												placeholder: koboToInput(preview.kobo),
												value: overrideVal !== void 0 ? koboToInput(overrideVal) : "",
												onChange: (e) => setItemOverride("cablePlanOverrides", key, e.target.value),
												className: `w-24 rounded-lg border bg-white px-2 py-1 text-right font-mono text-xs focus:border-[#0D5C2F] focus:outline-none ${preview.custom ? "border-[#0D5C2F] bg-[#EEF6F1] font-semibold" : "border-slate-300"}`
											}),
											preview.custom && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												title: "Reset to default fee",
												onClick: () => clearItemOverride("cablePlanOverrides", key),
												className: "rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, { className: "h-3.5 w-3.5" })
											})
										]
									})]
								}, key);
							})
						})
					]
				})]
			}),
			status?.configured && /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "rounded-xl border border-slate-200 bg-white p-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-semibold text-[#083D1F]",
							children: "Virtual Purchases History"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 text-xs text-slate-500",
							children: "Latest provider orders (separate from the SmartVarfy customer wallet ledger)."
						})] }), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex flex-wrap gap-1.5",
							children: [
								{
									id: "topup",
									label: "Airtime"
								},
								{
									id: "data",
									label: "Data"
								},
								{
									id: "cablesub",
									label: "Cable"
								},
								{
									id: "billpayment",
									label: "Electricity"
								},
								{
									id: "epin",
									label: "Exam PINs"
								}
							].map((item) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setHistoryType(item.id),
								className: `rounded-lg px-3 py-1.5 text-xs font-semibold ${historyType === item.id ? "bg-[#083D1F] text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`,
								children: item.label
							}, item.id))
						})]
					}),
					historyLoading && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "mt-4 text-xs text-slate-500",
						children: [
							"Loading ",
							historyType,
							" history…"
						]
					}),
					historyError && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900",
						children: historyError
					}),
					!historyLoading && !historyError && history && history.transactions.length === 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "mt-4 text-xs text-slate-500",
						children: [
							"No ",
							historyType,
							" transactions recorded yet."
						]
					}),
					!historyLoading && !historyError && history && history.transactions.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-4 overflow-x-auto",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
							className: "w-full min-w-[540px] text-left text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
								className: "border-b text-slate-500",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 pr-3",
										children: "Ref"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 pr-3",
										children: "Details"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 pr-3",
										children: "Status"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 text-right",
										children: "Amount"
									})
								]
							}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", { children: history.transactions.slice(0, 20).map((row, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
								className: "border-b last:border-0",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-2 pr-3 font-mono text-slate-600",
										children: String(row["ident"] ?? row["id"] ?? "—")
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-2 pr-3 text-slate-800",
										children: String(row["plan_name"] ?? row["plan_network"] ?? row["network_name"] ?? row["disco_name"] ?? row["exam_name"] ?? row["package"] ?? historyType)
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-2 pr-3 font-medium text-slate-700",
										children: String(row["Status"] ?? row["status"] ?? "—")
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-2 text-right font-mono font-semibold text-[#083D1F]",
										children: formatProviderNaira(row["paid_amount"] ?? row["plan_amount"] ?? row["amount"])
									})
								]
							}, String(row["id"] ?? row["ident"] ?? idx))) })]
						})
					})
				]
			})
		]
	});
};
// src/components/SiteOptimizerPanel.tsx
var PRESETS = {
	quality: {
		label: "High Quality",
		colors: 256,
		quality: 88,
		note: "Best visual fidelity with lighter metadata"
	},
	balanced: {
		label: "Balanced",
		colors: 128,
		quality: 82,
		note: "Recommended crispness with ~65–72% savings"
	},
	maximum: {
		label: "Smallest Size",
		colors: 64,
		quality: 72,
		note: "Aggressive reduction for fastest mobile load"
	}
};
function formatBytes(bytes) {
	if (bytes < 1024) return `${bytes} B`;
	const kb = bytes / 1024;
	if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
	return `${(kb / 1024).toFixed(2)} MB`;
}
function pctSaved(before, saved) {
	if (before <= 0 || saved <= 0) return "0%";
	return `${Math.round(saved / before * 100)}%`;
}
var SiteOptimizerPanel = () => {
	const [report, setReport] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(true);
	const [error, setError] = import_react.useState(null);
	const [feedback, setFeedbackState] = import_react.useState(null);
	const setFeedback = import_react.useCallback((next) => {
		setFeedbackState(next);
		if (next) showToast({
			kind: next.kind,
			text: next.text
		});
	}, []);
	const [scope, setScope] = import_react.useState("all");
	const [preset, setPreset] = import_react.useState("balanced");
	const [runningAll, setRunningAll] = import_react.useState(false);
	const [runningFile, setRunningFile] = import_react.useState(null);
	const [cacheBust, setCacheBust] = import_react.useState(Date.now());
	const [recentResults, setRecentResults] = import_react.useState({});
	const loadReport = import_react.useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const data = await apiRequest("/api/admin/optimizer/report");
			setReport(data);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not load asset report.");
		} finally {
			setLoading(false);
		}
	}, []);
	import_react.useEffect(() => {
		loadReport();
	}, [loadReport]);
	const handleOptimizeAll = async () => {
		const cfg = PRESETS[preset];
		setRunningAll(true);
		setFeedback(null);
		try {
			const data = await apiRequest("/api/admin/optimizer/optimize", {
				method: "POST",
				body: JSON.stringify({
					scope,
					colors: cfg.colors,
					quality: cfg.quality
				})
			});
			const map = {};
			for (const r of data.results) map[`${r.folder}/${r.name}`] = r;
			setRecentResults((prev) => ({
				...prev,
				...map
			}));
			setReport(data.report);
			setCacheBust(Date.now());
			if (data.summary.savedBytes > 0) setFeedback({
				kind: "success",
				text: `Optimized ${data.summary.optimizedCount} of ${data.summary.processed} image(s) — saved ${formatBytes(data.summary.savedBytes)} (${pctSaved(data.summary.beforeBytes, data.summary.savedBytes)} smaller).`
			});
			else setFeedback({
				kind: "info",
				text: `Checked ${data.summary.processed} image(s). All images are already at their smallest size for this preset.`
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Image optimization failed."
			});
		} finally {
			setRunningAll(false);
		}
	};
	const handleOptimizeOne = async (img) => {
		const cfg = PRESETS[preset];
		const key = `${img.folder}/${img.name}`;
		setRunningFile(key);
		setFeedback(null);
		try {
			const data = await apiRequest("/api/admin/optimizer/optimize", {
				method: "POST",
				body: JSON.stringify({
					scope: img.folder,
					colors: cfg.colors,
					quality: cfg.quality,
					target: {
						folder: img.folder,
						name: img.name
					}
				})
			});
			const result = data.results[0];
			if (result) {
				setRecentResults((prev) => ({
					...prev,
					[key]: result
				}));
				if (result.status === "optimized") setFeedback({
					kind: "success",
					text: `${img.name}: ${formatBytes(result.beforeBytes)} → ${formatBytes(result.afterBytes)} (${pctSaved(result.beforeBytes, result.savedBytes)} smaller).`
				});
				else if (result.status === "already_optimal") setFeedback({
					kind: "info",
					text: `${img.name} is already optimal for the ${cfg.label} preset.`
				});
				else setFeedback({
					kind: "error",
					text: `${img.name} could not be compressed: ${result.error || "Unknown error."}`
				});
			}
			setReport(data.report);
			setCacheBust(Date.now());
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Failed to optimize image."
			});
		} finally {
			setRunningFile(null);
		}
	};
	const visibleImages = (report?.images || []).filter((img) => scope === "all" || img.folder === scope);
	const largestChunkBytes = Math.max(1, ...report?.bundle.chunks.map((c) => c.bytes) || [1]);
	const busy = runningAll || Boolean(runningFile);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-start justify-between gap-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
					className: "font-display text-xl font-bold text-[#083D1F] flex items-center gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Gauge, { className: "h-5 w-5 text-[#0D5C2F]" }), "Site Speed & Image Optimizer"]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "mt-1 text-sm text-slate-600",
					children: "Compress portal images in-place without breaking any URLs, and monitor code bundle sizes for faster page loads."
				})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: loadReport,
					disabled: loading || busy,
					className: "inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}` }), "Refresh Scan"]
				})]
			}),
			error && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				role: "alert",
				className: "flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, { className: "mt-0.5 h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: error })]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl bg-[#083D1F] p-5 text-white",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-emerald-200",
								children: "Active Portal Images"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-2 font-mono text-2xl font-bold tabular-nums",
								children: report ? formatBytes(report.totalImageBytes) : "—"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 text-xs text-emerald-200/80",
								children: report ? `${report.totalImageCount} files across 3 folders` : "Scanning…"
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-slate-200 bg-white p-5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: "Production JS & CSS"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-2 font-mono text-2xl font-bold text-[#083D1F] tabular-nums",
								children: report ? report.bundle.available ? formatBytes(report.bundle.totalBytes) : "No build" : "—"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 text-xs text-slate-500",
								children: report?.bundle.available ? `${report.bundle.chunks.length} split chunks (JS ${formatBytes(report.bundle.jsBytes)} · CSS ${formatBytes(report.bundle.cssBytes)})` : "Run build to measure"
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-slate-200 bg-white p-5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: "Excluded Reference Files"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-2 font-mono text-2xl font-bold text-[#083D1F] tabular-nums",
								children: report ? formatBytes(report.referenceFolder.bytes) : "—"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 text-xs text-slate-500",
								children: report ? `${report.referenceFolder.fileCount} files skipped by PWA cache` : "Checking…"
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl border border-slate-200 bg-white p-5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: "Last Run Saved"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-2 font-mono text-2xl font-bold text-[#0D5C2F] tabular-nums",
								children: report?.lastRun ? formatBytes(report.lastRun.savedBytes) : "0 B"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 text-xs text-slate-500",
								children: report?.lastRun ? `${pctSaved(report.lastRun.beforeBytes, report.lastRun.savedBytes)} · ${formatDateTime(report.lastRun.ranAt)}` : "Not run yet this session"
							})
						]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-2xl border border-slate-200 bg-white p-5 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "font-display text-sm font-bold text-[#083D1F]",
								children: "Image Compression Preset"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: PRESETS[preset].note
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: handleOptimizeAll,
							disabled: busy || loading || visibleImages.length === 0,
							className: "inline-flex items-center gap-2 rounded-xl bg-[#0D5C2F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#083D1F] disabled:opacity-50 transition-colors",
							children: runningAll ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "h-4 w-4 animate-spin" }), "Optimizing…"] }) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(Sparkles, { className: "h-4 w-4" }),
								"Optimize ",
								scope === "all" ? "All Images" : `${scope} (${visibleImages.length})`
							] })
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "grid grid-cols-1 sm:grid-cols-3 gap-2.5",
						children: Object.keys(PRESETS).map((key) => {
							const p = PRESETS[key];
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: busy,
								onClick: () => setPreset(key),
								className: `rounded-xl border p-3 text-left transition-colors ${preset === key ? "border-[#0D5C2F] bg-[#EEF6F1] ring-1 ring-[#0D5C2F]/20" : "border-slate-200 bg-slate-50 hover:bg-white"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs font-bold text-[#083D1F]",
									children: p.label
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "mt-0.5 text-[11px] text-slate-500",
									children: [
										p.colors,
										" colors · ",
										p.quality,
										"% JPEG/WebP"
									]
								})]
							}, key);
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex flex-wrap gap-2 pt-2 border-t border-slate-100",
						children: [
							{
								id: "all",
								label: `All (${report?.totalImageCount || 0})`
							},
							{
								id: "services",
								label: `Services (${report?.folderTotals.services.count || 0} · ${formatBytes(report?.folderTotals.services.bytes || 0)})`
							},
							{
								id: "slips",
								label: `Slips (${report?.folderTotals.slips.count || 0} · ${formatBytes(report?.folderTotals.slips.bytes || 0)})`
							},
							{
								id: "vtu",
								label: `VTU Logos (${report?.folderTotals.vtu.count || 0} · ${formatBytes(report?.folderTotals.vtu.bytes || 0)})`
							}
						].map((item) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setScope(item.id),
							className: `rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${scope === item.id ? "bg-[#083D1F] text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`,
							children: item.label
						}, item.id))
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-2xl border border-slate-200 bg-white overflow-hidden",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between border-b border-slate-100 px-5 py-3.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
						className: "font-display text-sm font-bold text-[#083D1F] flex items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Image, { className: "h-4 w-4 text-[#0D5C2F]" }), "Portal Image Assets"]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "text-xs text-slate-500",
						children: "Original files replaced only when smaller"
					})]
				}), loading && !report ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-center gap-2 py-12 text-sm text-slate-500",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "h-4 w-4 animate-spin" }), "Scanning image files…"]
				}) : visibleImages.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "py-10 text-center text-sm text-slate-500",
					children: "No images found in this folder."
				}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "overflow-x-auto",
					children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
						className: "w-full text-left text-sm",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", {
							className: "bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "px-5 py-3",
									children: "Asset"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "px-4 py-3",
									children: "Folder"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "px-4 py-3",
									children: "Dimensions"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "px-4 py-3",
									children: "Size"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "px-4 py-3",
									children: "Status"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("th", {
									className: "px-5 py-3 text-right",
									children: "Action"
								})
							] })
						}), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
							className: "divide-y divide-slate-100",
							children: visibleImages.map((img) => {
								const key = `${img.folder}/${img.name}`;
								const recent = recentResults[key];
								const isWorking = runningFile === key;
								return /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
									className: "hover:bg-slate-50/70",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("td", {
											className: "px-5 py-3",
											children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center gap-3",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1",
													children: /* @__PURE__ */ import_jsx_runtime.jsx("img", {
														src: `${img.url}?v=${cacheBust}`,
														alt: img.name,
														className: "h-full w-full object-contain",
														loading: "lazy"
													})
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "font-mono text-xs font-semibold text-[#083D1F]",
													children: img.name
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[11px] text-slate-400",
													children: img.format
												})] })]
											})
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("td", {
											className: "px-4 py-3 text-xs font-medium capitalize text-slate-600",
											children: img.folder
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("td", {
											className: "px-4 py-3 font-mono text-xs text-slate-600 tabular-nums",
											children: img.width > 0 ? `${img.width}×${img.height}` : "—"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("td", {
											className: "px-4 py-3 font-mono text-xs font-semibold text-[#083D1F] tabular-nums",
											children: formatBytes(img.bytes)
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("td", {
											className: "px-4 py-3 text-xs",
											children: recent?.status === "optimized" ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-semibold text-emerald-700",
												children: [
													"Saved ",
													formatBytes(recent.savedBytes),
													" (",
													pctSaved(recent.beforeBytes, recent.savedBytes),
													")"
												]
											}) : recent?.status === "already_optimal" ? /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-slate-500",
												children: "Optimal"
											}) : recent?.status === "failed" ? /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-medium text-red-600",
												children: "Failed"
											}) : img.bytes > 40960 ? /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-medium text-amber-700",
												children: "Can shrink"
											}) : /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-slate-500",
												children: "Lightweight"
											})
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("td", {
											className: "px-5 py-3 text-right",
											children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												disabled: busy,
												onClick: () => handleOptimizeOne(img),
												className: "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#083D1F] hover:border-[#0D5C2F] hover:bg-[#EEF6F1] disabled:opacity-50",
												children: [isWorking ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "h-3.5 w-3.5 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Zap, { className: "h-3.5 w-3.5" }), "Optimize"]
											})
										})
									]
								}, key);
							})
						})]
					})
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 lg:grid-cols-2 gap-6",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-2xl border border-slate-200 bg-white p-5 space-y-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
							className: "font-display text-sm font-bold text-[#083D1F] flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Package, { className: "h-4 w-4 text-[#0D5C2F]" }), "Production Bundle Chunks"]
						}), report?.bundle.available && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "font-mono text-xs font-semibold text-slate-600 tabular-nums",
							children: [formatBytes(report.bundle.totalBytes), " total"]
						})]
					}), !report?.bundle.available ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-slate-500",
						children: "Build the app to inspect generated JS and CSS chunks."
					}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "space-y-3",
						children: report.bundle.chunks.map((chunk) => {
							const widthPct = Math.max(4, Math.round(chunk.bytes / largestChunkBytes * 100));
							return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "truncate font-mono text-slate-700",
										children: chunk.name
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "shrink-0 font-mono font-semibold text-[#083D1F] tabular-nums",
										children: formatBytes(chunk.bytes)
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "h-2 w-full overflow-hidden rounded-full bg-slate-100",
									children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: `h-full rounded-full ${chunk.kind === "css" ? "bg-sky-500" : chunk.kind === "worker" ? "bg-amber-500" : "bg-[#0D5C2F]"}`,
										style: { width: `${widthPct}%` }
									})
								})]
							}, chunk.name);
						})
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-2xl border border-slate-200 bg-white p-5 space-y-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
						className: "font-display text-sm font-bold text-[#083D1F] flex items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Zap, { className: "h-4 w-4 text-[#0D5C2F]" }), "Active Speed Optimizations"]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "space-y-3",
						children: (report?.optimizationsEnabled || []).map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "mt-0.5 h-4 w-4 shrink-0 text-[#0D5C2F]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs font-bold text-[#083D1F]",
								children: item.label
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-0.5 text-[11px] text-slate-600",
								children: item.detail
							})] })]
						}, item.label))
					})]
				})]
			})
		]
	});
};
// src/components/AdminTeamPanel.tsx
var PERMISSION_LABELS = {
	"overview:read": "Overview & Analytics",
	"customers:manage": "Accounts & Messages",
	"verifications:read": "Verifications (View & Approve)",
	"pricing:manage": "Services & Pricing",
	"api_config:manage": "API, Virtual Purchases & Optimizer",
	"finance:manage": "Finance, Wallets & Refunds",
	"audit:read": "Audit & API Logs",
	"admins:manage": "Admins & Permissions"
};
function labelForPermission(code) {
	return PERMISSION_LABELS[code] || code;
}
var InlineNoticeBox = ({ notice }) => {
	if (!notice) return null;
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		role: "status",
		className: `mt-2.5 rounded-lg border px-3 py-2 text-xs font-medium ${notice.kind === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-red-50 border-red-200 text-red-700"}`,
		children: notice.text
	});
};
var PermissionChecklist = ({ allPermissions, rolePresets, selected, allowedToGrant, lockedCodes = [], onChange }) => {
	const grantableCodes = import_react.useMemo(() => allPermissions.map((p) => p.code).filter((c) => allowedToGrant.has(c)), [allPermissions, allowedToGrant]);
	const selectedSet = import_react.useMemo(() => new Set(selected), [selected]);
	const lockedSet = import_react.useMemo(() => new Set(lockedCodes), [lockedCodes]);
	const allSelected = grantableCodes.length > 0 && grantableCodes.every((code) => selectedSet.has(code));
	const handleToggleAll = () => {
		if (allSelected) onChange(grantableCodes.filter((c) => lockedSet.has(c)), void 0);
		else onChange(Array.from(/* @__PURE__ */ new Set([...lockedCodes, ...grantableCodes])), void 0);
	};
	const handleToggleCode = (code) => {
		if (!allowedToGrant.has(code) || lockedSet.has(code)) return;
		if (selectedSet.has(code)) onChange(selected.filter((c) => c !== code), void 0);
		else onChange([...selected, code], void 0);
	};
	const handleApplyPreset = (preset) => {
		const allowed = preset.permissions.filter((c) => allowedToGrant.has(c));
		onChange(Array.from(/* @__PURE__ */ new Set([...lockedCodes, ...allowed])), preset.name);
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-3",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "flex flex-wrap items-center justify-between gap-2",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center gap-1.5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
					className: "text-xs font-semibold text-[#083D1F]",
					children: "Quick Presets:"
				}), rolePresets.map((preset) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => handleApplyPreset(preset),
					className: "px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:border-[#0D5C2F] hover:text-[#083D1F] transition-colors",
					children: preset.name
				}, preset.name))]
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex items-center gap-2",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
					className: "text-[11px] font-mono text-slate-500",
					children: [
						selected.length,
						"/",
						allPermissions.length,
						" selected"
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: handleToggleAll,
					className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#0D5C2F]/30 bg-[#EEF6F1] text-[11px] font-semibold text-[#083D1F] hover:bg-[#DDEEE4] transition-colors",
					children: [allSelected ? /* @__PURE__ */ import_jsx_runtime.jsx(Square, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ import_jsx_runtime.jsx(SquareCheckBig, { className: "w-3.5 h-3.5" }), allSelected ? "Clear All" : "Select All Options"]
				})]
			})]
		}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
			className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5",
			children: allPermissions.map((perm) => {
				const checked = selectedSet.has(perm.code);
				const canGrant = allowedToGrant.has(perm.code);
				const isLocked = lockedSet.has(perm.code);
				return /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
					className: `flex items-start gap-2.5 rounded-lg border p-2.5 transition-colors ${checked ? "border-[#0D5C2F] bg-[#EEF6F1]" : "border-slate-200 bg-white hover:border-slate-300"} ${!canGrant || isLocked ? "opacity-70 cursor-not-allowed" : "cursor-pointer"}`,
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
						type: "checkbox",
						checked,
						disabled: !canGrant || isLocked,
						onChange: () => handleToggleCode(perm.code),
						className: "mt-0.5 accent-[#083D1F]"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
						className: "min-w-0",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "block text-xs font-semibold text-[#083D1F] leading-tight",
								children: labelForPermission(perm.code)
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "block mt-0.5 text-[11px] text-slate-600 leading-snug",
								children: perm.description
							}),
							isLocked && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "block mt-0.5 text-[10px] font-medium text-emerald-800",
								children: "Required for your own account"
							})
						]
					})]
				}, perm.code);
			})
		})]
	});
};
var AdminTeamPanel = ({ currentUserId, currentUserPermissions }) => {
	const [adminsList, setAdminsList] = import_react.useState([]);
	const [allPermissions, setAllPermissions] = import_react.useState([]);
	const [rolePresets, setRolePresets] = import_react.useState([]);
	const [loading, setLoading] = import_react.useState(true);
	const [loadError, setLoadError] = import_react.useState(null);
	const [mode, setMode] = import_react.useState("promote");
	const [candidateSearch, setCandidateSearch] = import_react.useState("");
	const [candidates, setCandidates] = import_react.useState([]);
	const [selectedCandidateId, setSelectedCandidateId] = import_react.useState("");
	const [createForm, setCreateForm] = import_react.useState({
		fullName: "",
		email: "",
		phone: "",
		password: ""
	});
	const [department, setDepartment] = import_react.useState("Platform Operations");
	const [selectedPreset, setSelectedPreset] = import_react.useState(void 0);
	const [selectedPermissions, setSelectedPermissions] = import_react.useState([]);
	const [submittingAdd, setSubmittingAdd] = import_react.useState(false);
	const [addNotice, setAddNotice] = import_react.useState(null);
	const [editingUserId, setEditingUserId] = import_react.useState(null);
	const [editDepartment, setEditDepartment] = import_react.useState("");
	const [editIsActive, setEditIsActive] = import_react.useState(true);
	const [editPreset, setEditPreset] = import_react.useState(void 0);
	const [editPermissions, setEditPermissions] = import_react.useState([]);
	const [savingEdit, setSavingEdit] = import_react.useState(false);
	const [editNotice, setEditNotice] = import_react.useState(null);
	const [confirmRemoveId, setConfirmRemoveId] = import_react.useState(null);
	const [removingId, setRemovingId] = import_react.useState(null);
	const allowedToGrant = import_react.useMemo(() => new Set(currentUserPermissions), [currentUserPermissions]);
	const loadAdmins = import_react.useCallback(async () => {
		setLoading(true);
		setLoadError(null);
		try {
			const data = await apiRequest("/api/admin/admins");
			setAdminsList(data.admins);
			setAllPermissions(data.permissions);
			setRolePresets(data.rolePresets);
			setSelectedPermissions((prev) => {
				if (prev.length > 0) return prev;
				return data.permissions.map((p) => p.code).filter((code) => code === "overview:read" || code === "verifications:read");
			});
		} catch (err) {
			setLoadError(err instanceof Error ? err.message : "Unable to load administrators.");
		} finally {
			setLoading(false);
		}
	}, []);
	const loadCandidates = import_react.useCallback(async (q) => {
		try {
			const data = await apiRequest(`/api/admin/admins/candidates?q=${encodeURIComponent(q)}`);
			setCandidates(data.candidates);
		} catch {}
	}, []);
	import_react.useEffect(() => {
		loadAdmins();
		loadCandidates("");
	}, [loadAdmins, loadCandidates]);
	const handleAddOrPromote = async (e) => {
		e.preventDefault();
		setAddNotice(null);
		if (selectedPermissions.length === 0) {
			setAddNotice({
				kind: "error",
				text: "Select at least one permission option for this admin."
			});
			return;
		}
		if (mode === "promote" && !selectedCandidateId) {
			setAddNotice({
				kind: "error",
				text: "Choose an existing account to promote to admin."
			});
			return;
		}
		setSubmittingAdd(true);
		try {
			const payload = mode === "promote" ? {
				mode: "promote",
				userId: Number(selectedCandidateId),
				department: department.trim() || "Platform Operations",
				rolePreset: selectedPreset,
				permissions: selectedPermissions
			} : {
				mode: "create",
				fullName: createForm.fullName.trim(),
				email: createForm.email.trim(),
				phone: createForm.phone.trim(),
				password: createForm.password,
				department: department.trim() || "Platform Operations",
				rolePreset: selectedPreset,
				permissions: selectedPermissions
			};
			const res = await apiRequest("/api/admin/admins", {
				method: "POST",
				body: JSON.stringify(payload)
			});
			setAddNotice({
				kind: "success",
				text: res.message
			});
			setSelectedCandidateId("");
			setCreateForm({
				fullName: "",
				email: "",
				phone: "",
				password: ""
			});
			await Promise.all([loadAdmins(), loadCandidates(candidateSearch)]);
		} catch (err) {
			setAddNotice({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to save administrator access."
			});
		} finally {
			setSubmittingAdd(false);
		}
	};
	const openEditor = (member) => {
		setEditingUserId(member.userId);
		setEditDepartment(member.department);
		setEditIsActive(member.isActive);
		setEditPreset(member.roleName === "Custom Role" ? void 0 : member.roleName);
		setEditPermissions([...member.permissions]);
		setEditNotice(null);
		setConfirmRemoveId(null);
	};
	const handleSaveEdit = async (member) => {
		setEditNotice(null);
		if (editPermissions.length === 0) {
			setEditNotice({
				kind: "error",
				text: "Keep at least one permission selected."
			});
			return;
		}
		setSavingEdit(true);
		try {
			const res = await apiRequest(`/api/admin/admins/${member.userId}`, {
				method: "PATCH",
				body: JSON.stringify({
					department: editDepartment.trim() || "Platform Operations",
					isActive: editIsActive,
					rolePreset: editPreset,
					permissions: editPermissions
				})
			});
			setEditNotice({
				kind: "success",
				text: res.message
			});
			await loadAdmins();
		} catch (err) {
			setEditNotice({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to update administrator permissions."
			});
		} finally {
			setSavingEdit(false);
		}
	};
	const handleRemoveAdmin = async (member) => {
		setEditNotice(null);
		setRemovingId(member.userId);
		try {
			const res = await apiRequest(`/api/admin/admins/${member.userId}`, { method: "DELETE" });
			setConfirmRemoveId(null);
			setEditingUserId(null);
			setAddNotice({
				kind: "success",
				text: res.message
			});
			await Promise.all([loadAdmins(), loadCandidates(candidateSearch)]);
		} catch (err) {
			setEditNotice({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to remove admin access."
			});
		} finally {
			setRemovingId(null);
		}
	};
	const activeCount = adminsList.filter((a) => a.isActive).length;
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl bg-[#083D1F] text-white p-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-emerald-200",
							children: "Total Administrators"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 font-mono text-2xl font-semibold tabular-nums",
							children: adminsList.length
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl bg-white border border-slate-200 p-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-slate-500",
							children: "Active Admins"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums",
							children: activeCount
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-xl bg-white border border-slate-200 p-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-slate-500",
							children: "Permission Options"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 font-mono text-2xl font-semibold text-[#083D1F] tabular-nums",
							children: allPermissions.length
						})]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
				onSubmit: handleAddOrPromote,
				className: "rounded-xl bg-white border border-slate-200 p-5 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
							className: "font-display text-base font-semibold text-[#083D1F] flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(UserPlus, { className: "w-4 h-4 text-[#0D5C2F]" }), "Add or Promote Administrator"]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-slate-500 mt-0.5",
							children: "Choose an existing account or create a new admin, then pick the exact options they can access."
						})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setMode("promote");
									setAddNotice(null);
								},
								className: `px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${mode === "promote" ? "bg-[#083D1F] text-white" : "text-slate-600 hover:text-[#083D1F]"}`,
								children: "Promote Existing User"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setMode("create");
									setAddNotice(null);
								},
								className: `px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${mode === "create" ? "bg-[#083D1F] text-white" : "text-slate-600 hover:text-[#083D1F]"}`,
								children: "Create New Admin"
							})]
						})]
					}),
					mode === "promote" ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 md:grid-cols-3 gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "md:col-span-2 space-y-1.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-medium text-slate-700",
									children: "Find & Select Account"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "relative flex-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: candidateSearch,
											onChange: (e) => setCandidateSearch(e.target.value),
											placeholder: "Search user name, email, or phone...",
											className: "w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs"
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => void loadCandidates(candidateSearch),
										className: "px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50",
										children: "Search"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: selectedCandidateId,
									onChange: (e) => setSelectedCandidateId(e.target.value),
									className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "",
										children: candidates.length === 0 ? "No customer accounts found" : `Select from ${candidates.length} account(s)...`
									}), candidates.map((c) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
										value: c.id,
										children: [
											c.fullName,
											" — ",
											c.email
										]
									}, c.id))]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-1.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700",
								children: "Department / Title"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: department,
								onChange: (e) => setDepartment(e.target.value),
								placeholder: "e.g. Support & Operations",
								className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
							})]
						})]
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1",
								children: "Full Name"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								required: true,
								value: createForm.fullName,
								onChange: (e) => setCreateForm((p) => ({
									...p,
									fullName: e.target.value
								})),
								placeholder: "e.g. Ada Okonkwo",
								className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1",
								children: "Email Address"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "email",
								required: true,
								value: createForm.email,
								onChange: (e) => setCreateForm((p) => ({
									...p,
									email: e.target.value
								})),
								placeholder: "admin@domain.com",
								className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1",
								children: "Phone (optional)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "tel",
								value: createForm.phone,
								onChange: (e) => setCreateForm((p) => ({
									...p,
									phone: e.target.value
								})),
								placeholder: "08030000000",
								className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1",
								children: "Temporary Password"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "password",
								required: true,
								minLength: 8,
								value: createForm.password,
								onChange: (e) => setCreateForm((p) => ({
									...p,
									password: e.target.value
								})),
								placeholder: "Min 8 characters",
								className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1",
								children: "Department"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: department,
								onChange: (e) => setDepartment(e.target.value),
								placeholder: "Platform Operations",
								className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
							})] })
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "pt-2 border-t border-slate-100",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(PermissionChecklist, {
							allPermissions,
							rolePresets,
							selected: selectedPermissions,
							allowedToGrant,
							onChange: (next, preset) => {
								setSelectedPermissions(next);
								setSelectedPreset(preset);
							}
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "pt-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "submit",
							disabled: submittingAdd,
							className: `inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#083D1F] text-white text-xs font-semibold hover:bg-[#0D5C2F] disabled:opacity-60 ${submittingAdd ? "sv-btn-loading" : ""}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(UserCheck, { className: "w-4 h-4" }), mode === "promote" ? "Grant Admin Access" : "Create Admin Account"]
						}), /* @__PURE__ */ import_jsx_runtime.jsx(InlineNoticeBox, { notice: addNotice })]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-xl bg-white border border-slate-200 overflow-hidden",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
						className: "font-display text-base font-semibold text-[#083D1F] flex items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "w-4 h-4 text-[#0D5C2F]" }), "Current Administrators & Permission Audit"]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-slate-500 mt-0.5",
						children: "Review every admin's access level and click Edit / Audit to change options or pause access."
					})] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: () => void loadAdmins(),
						className: "px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50",
						children: "Refresh"
					})]
				}), loading ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "p-6 text-xs text-slate-500",
					children: "Loading administrators..."
				}) : loadError ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "p-6 text-xs text-red-700",
					children: loadError
				}) : adminsList.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "p-6 text-xs text-slate-500",
					children: "No administrator accounts found."
				}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "divide-y divide-slate-200",
					children: adminsList.map((member) => {
						const isSelf = member.userId === currentUserId;
						const isEditing = editingUserId === member.userId;
						const hasAll = allPermissions.length > 0 && member.permissions.length === allPermissions.length;
						return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "p-5 space-y-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-display text-sm font-semibold text-[#083D1F]",
													children: member.fullName
												}),
												isSelf && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[11px] font-semibold text-emerald-800",
													children: "(You)"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: `text-[11px] font-semibold px-2 py-0.5 rounded-md ${member.isActive ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-amber-50 text-amber-800 border border-amber-200"}`,
													children: member.isActive ? "Active" : "Paused"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[11px] font-mono text-slate-600",
													children: member.roleName
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-xs text-slate-600 mt-0.5 break-all",
											children: [
												member.email,
												" · ",
												member.department
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[11px] text-slate-500 mt-1",
											children: [
												"Access:",
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-medium text-slate-700",
													children: hasAll ? `All ${member.permissions.length} options` : member.permissions.map(labelForPermission).join(", ") || "None"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[11px] text-slate-400 mt-0.5",
											children: [
												"Last login: ",
												member.lastLoginAt ? formatDateTime(member.lastLoginAt) : "Never",
												" · Added:",
												" ",
												formatDateTime(member.createdAt)
											]
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "shrink-0",
									children: isEditing ? /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => {
											setEditingUserId(null);
											setEditNotice(null);
											setConfirmRemoveId(null);
										},
										className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-3.5 h-3.5" }), "Close"]
									}) : /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => openEditor(member),
										className: "px-3.5 py-2 rounded-lg bg-[#EEF6F1] border border-[#0D5C2F]/25 text-xs font-semibold text-[#083D1F] hover:bg-[#DDEEE4]",
										children: "Edit / Audit Access"
									})
								})]
							}), isEditing && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl bg-[#F8FAF9] border border-slate-200 p-4 space-y-4",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-xs font-medium text-slate-700 mb-1",
											children: "Department / Title"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: editDepartment,
											onChange: (e) => setEditDepartment(e.target.value),
											className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
										})] }), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "flex items-end pb-1.5",
											children: /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: `inline-flex items-center gap-2 text-xs font-medium text-slate-700 ${isSelf ? "opacity-70 cursor-not-allowed" : "cursor-pointer"}`,
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "checkbox",
													checked: editIsActive,
													disabled: isSelf,
													onChange: (e) => setEditIsActive(e.target.checked),
													className: "accent-[#083D1F]"
												}), "Admin access active"]
											})
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(PermissionChecklist, {
										allPermissions,
										rolePresets,
										selected: editPermissions,
										allowedToGrant,
										lockedCodes: isSelf ? ["admins:manage"] : [],
										onChange: (next, preset) => {
											setEditPermissions(next);
											setEditPreset(preset);
										}
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "pt-1 flex flex-wrap items-center justify-between gap-3",
										children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: savingEdit,
													onClick: () => void handleSaveEdit(member),
													className: `px-4 py-2 rounded-lg bg-[#083D1F] text-white text-xs font-semibold hover:bg-[#0D5C2F] disabled:opacity-60 ${savingEdit ? "sv-btn-loading" : ""}`,
													children: "Save Permissions"
												}),
												!isSelf && confirmRemoveId !== member.userId && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
													type: "button",
													onClick: () => setConfirmRemoveId(member.userId),
													className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 bg-white text-xs font-semibold text-red-700 hover:bg-red-50",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "w-3.5 h-3.5" }), "Remove Admin"]
												}),
												!isSelf && confirmRemoveId === member.userId && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "inline-flex items-center gap-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														disabled: removingId === member.userId,
														onClick: () => void handleRemoveAdmin(member),
														className: `px-3 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-60 ${removingId === member.userId ? "sv-btn-loading" : ""}`,
														children: "Confirm Remove Admin"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: () => setConfirmRemoveId(null),
														className: "px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-600 hover:bg-white",
														children: "Cancel"
													})]
												})
											]
										})
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(InlineNoticeBox, { notice: editNotice })
								]
							})]
						}, member.adminId);
					})
				})]
			})
		]
	});
};
// src/pages/AdminConsole.tsx
var MAPPABLE_OPERATIONS = [
	{
		key: "hubbu.balance",
		label: "Hubbu Wallet Balance (GET)",
		hint: "e.g. /balance"
	},
	{
		key: "nin.verify",
		label: "NIN Verification",
		hint: "e.g. /nin/verify"
	},
	{
		key: "nin.validation",
		label: "NIN Validation",
		hint: "e.g. /nin/validation"
	},
	{
		key: "nin.info_match",
		label: "NIN Information Match",
		hint: "e.g. /nin/match"
	},
	{
		key: "nin.modification",
		label: "NIN Modification Request",
		hint: "e.g. /nin/modification"
	},
	{
		key: "nin.personalisation",
		label: "NIN Personalisation",
		hint: "e.g. /nin/personalisation"
	},
	{
		key: "ipe.clearance",
		label: "IPE Clearance",
		hint: "e.g. /ipe/clearance"
	},
	{
		key: "bvn.verify",
		label: "BVN Verification",
		hint: "e.g. /bvn/verify"
	},
	{
		key: "bvn.retrieval",
		label: "BVN Retrieval",
		hint: "e.g. /bvn/retrieval"
	},
	{
		key: "bvn.info_match",
		label: "BVN Information Match",
		hint: "e.g. /bvn/match"
	},
	{
		key: "bvn.modification",
		label: "BVN Modification Request",
		hint: "e.g. /bvn/modification"
	},
	{
		key: "cac.verify",
		label: "CAC Business Verification",
		hint: "e.g. /cac/verify"
	},
	{
		key: "slips.download",
		label: "Slips Download (GET)",
		hint: "e.g. /slips/download"
	}
];
var AdminConsole = ({ user, onRefreshPublicServices, onSwitchToCustomer, onLogout, registerBackHandler }) => {
	const [tab, setTab] = import_react.useState("overview");
	const [tabHistory, setTabHistory] = import_react.useState([]);
	const [mobileNavOpen, setMobileNavOpen] = import_react.useState(false);
	const [feedback, setFeedbackState] = import_react.useState(null);
	const setFeedback = import_react.useCallback((next) => {
		setFeedbackState(next);
		if (next) showToast({
			kind: next.kind,
			text: next.text
		});
	}, []);
	const navigateTab = import_react.useCallback((next) => {
		setTab((prev) => {
			if (prev === next) return prev;
			setTabHistory((hist) => [...hist.slice(-15), prev]);
			return next;
		});
	}, []);
	const [overview, setOverview] = import_react.useState({
		totalCustomers: 0,
		activeCustomers: 0,
		suspendedCustomers: 0,
		totalVerifications: 0,
		succeeded: 0,
		failed: 0,
		pending: 0,
		revenueKobo: 0,
		totalFundedKobo: 0,
		totalWalletLiabilityKobo: 0,
		providerEnvironment: "mock",
		providerName: "Unconfigured Provider"
	});
	const [dailySeries, setDailySeries] = import_react.useState([]);
	const [customers, setCustomers] = import_react.useState([]);
	const [customerSearch, setCustomerSearch] = import_react.useState("");
	const [customerRoleFilter, setCustomerRoleFilter] = import_react.useState("all");
	const [selectedCustomerTx, setSelectedCustomerTx] = import_react.useState(null);
	const [editingBalanceTarget, setEditingBalanceTarget] = import_react.useState(null);
	const [balanceForm, setBalanceForm] = import_react.useState({
		mode: "credit",
		amountNaira: "",
		reason: ""
	});
	const [savingBalance, setSavingBalance] = import_react.useState(false);
	const [verifications, setVerifications] = import_react.useState([]);
	const [verSearch, setVerSearch] = import_react.useState("");
	const [verCategory, setVerCategory] = import_react.useState("ALL");
	const [verStatus, setVerStatus] = import_react.useState("all");
	const [services, setServices] = import_react.useState([]);
	const [apiConfig, setApiConfig] = import_react.useState(null);
	const [apiStats, setApiStats] = import_react.useState({
		totalCalls: 0,
		errorCalls: 0
	});
	const [hubbuBalance, setHubbuBalance] = import_react.useState(null);
	const [checkingBalance, setCheckingBalance] = import_react.useState(false);
	const [routeProbeResults, setRouteProbeResults] = import_react.useState({});
	const [probingRoutes, setProbingRoutes] = import_react.useState(false);
	const [probeMessage, setProbeMessage] = import_react.useState(null);
	const [apiForm, setApiForm] = import_react.useState({
		providerName: "Hubbu",
		baseUrl: "",
		environment: "mock",
		apiSecretKey: "",
		paystackSecretKey: "",
		authHeaderType: "bearer",
		authHeaderName: "Authorization",
		endpointMappings: {},
		timeoutMs: 15e3,
		maxRetries: 1,
		paymentGatewayProvider: "paystack",
		isEnabled: true
	});
	const [financeTx, setFinanceTx] = import_react.useState([]);
	const [financePayments, setFinancePayments] = import_react.useState([]);
	const [refundForm, setRefundForm] = import_react.useState({
		verificationReference: "",
		reason: ""
	});
	const [auditLogs, setAuditLogs] = import_react.useState([]);
	const [apiLogs, setApiLogs] = import_react.useState([]);
	const [adminNotifications, setAdminNotifications] = import_react.useState([]);
	const [adminMsgForm, setAdminMsgForm] = import_react.useState({
		target: "all",
		userId: "",
		title: "",
		message: "",
		type: "info"
	});
	const [sendingAdminMsg, setSendingAdminMsg] = import_react.useState(false);
	const loadOverview = import_react.useCallback(async () => {
		try {
			const data = await apiRequest("/api/admin/overview");
			setOverview(data.overview);
			setDailySeries(data.dailySeries);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to load overview."
			});
		}
	}, []);
	const loadCustomers = import_react.useCallback(async (q = "", role = "all") => {
		try {
			const data = await apiRequest(`/api/admin/customers?q=${encodeURIComponent(q)}&role=${encodeURIComponent(role)}`);
			setCustomers(data.customers);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to load accounts."
			});
		}
	}, []);
	const loadVerifications = import_react.useCallback(async () => {
		try {
			const params = new URLSearchParams({
				q: verSearch,
				category: verCategory,
				status: verStatus
			});
			const data = await apiRequest(`/api/admin/verifications?${params}`);
			setVerifications(data.verifications);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to load verifications."
			});
		}
	}, [
		verSearch,
		verCategory,
		verStatus
	]);
	const loadServices = import_react.useCallback(async () => {
		try {
			const data = await apiRequest("/api/admin/services");
			setServices(data.services);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to load services."
			});
		}
	}, []);
	const loadHubbuBalance = import_react.useCallback(async () => {
		setCheckingBalance(true);
		try {
			const res = await apiRequest("/api/admin/hubbu/balance");
			setHubbuBalance(res);
		} catch (err) {
			setHubbuBalance({
				ok: false,
				balance: null,
				currency: "NGN",
				message: err instanceof Error ? err.message : "Unable to check Hubbu balance.",
				httpStatus: null,
				checkedAt: (/* @__PURE__ */ new Date()).toISOString()
			});
		} finally {
			setCheckingBalance(false);
		}
	}, []);
	const handleResolveVerification = async (reference, action) => {
		try {
			const res = await apiRequest(`/api/admin/verifications/${encodeURIComponent(reference)}/resolve`, {
				method: "POST",
				body: JSON.stringify({ action })
			});
			setFeedback({
				kind: "success",
				text: res.message
			});
			await Promise.all([loadVerifications(), loadOverview()]);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to update verification."
			});
		}
	};
	const loadAdminNotifications = import_react.useCallback(async () => {
		try {
			const res = await apiRequest("/api/admin/notifications");
			setAdminNotifications(res.notifications || []);
		} catch {}
	}, []);
	const handleMarkAdminNotificationsRead = import_react.useCallback(async () => {
		try {
			await apiRequest("/api/admin/notifications/mark-read", { method: "POST" });
			setAdminNotifications((prev) => prev.map((n) => ({
				...n,
				isRead: true
			})));
		} catch {}
	}, []);
	const handleSendAdminMessage = async (e) => {
		e.preventDefault();
		setSendingAdminMsg(true);
		try {
			const payload = {
				target: adminMsgForm.target,
				userId: adminMsgForm.target === "single" ? Number(adminMsgForm.userId) : void 0,
				title: adminMsgForm.title.trim(),
				message: adminMsgForm.message.trim(),
				type: adminMsgForm.type
			};
			const res = await apiRequest("/api/admin/notifications/send", {
				method: "POST",
				body: JSON.stringify(payload)
			});
			setAdminMsgForm((prev) => ({
				...prev,
				title: "",
				message: ""
			}));
			setFeedback({
				kind: "success",
				text: res.message
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to send message."
			});
		} finally {
			setSendingAdminMsg(false);
		}
	};
	import_react.useEffect(() => {
		loadAdminNotifications();
	}, [loadAdminNotifications]);
	const loadApiConfig = import_react.useCallback(async () => {
		try {
			const data = await apiRequest("/api/admin/api-config");
			setApiConfig(data.config);
			setApiStats(data.stats);
			setApiForm({
				providerName: data.config.providerName || "Hubbu",
				baseUrl: data.config.baseUrl,
				environment: data.config.configuredEnvironment,
				apiSecretKey: "",
				paystackSecretKey: "",
				authHeaderType: data.config.authHeaderType || "bearer",
				authHeaderName: data.config.authHeaderName || "Authorization",
				endpointMappings: data.config.endpointMappings || {},
				timeoutMs: data.config.timeoutMs,
				maxRetries: data.config.maxRetries,
				paymentGatewayProvider: "paystack",
				isEnabled: data.config.isEnabled
			});
			if (data.config.environment !== "mock" && data.config.hasApiKey) loadHubbuBalance();
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to load API config."
			});
		}
	}, [loadHubbuBalance]);
	const loadFinance = import_react.useCallback(async () => {
		try {
			const data = await apiRequest("/api/admin/finance");
			setFinanceTx(data.transactions);
			setFinancePayments(data.payments);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to load finance data."
			});
		}
	}, []);
	const loadLogs = import_react.useCallback(async () => {
		try {
			const data = await apiRequest("/api/admin/logs");
			setAuditLogs(data.auditLogs);
			setApiLogs(data.apiRequestLogs);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to load logs."
			});
		}
	}, []);
	const adminPerms = import_react.useMemo(() => user.admin?.permissions || [], [user.admin?.permissions]);
	const hasPermission = import_react.useCallback((code) => adminPerms.includes(code) || code === "admins:manage" && user.admin?.roleName === "Super Admin", [adminPerms, user.admin?.roleName]);
	import_react.useEffect(() => {
		if (tab === "overview" && hasPermission("overview:read")) loadOverview();
		if (tab === "customers" && hasPermission("customers:manage")) loadCustomers(customerSearch, customerRoleFilter);
		if (tab === "verifications" && hasPermission("verifications:read")) loadVerifications();
		if (tab === "pricing" && hasPermission("pricing:manage")) loadServices();
		if (tab === "api" && hasPermission("api_config:manage")) loadApiConfig();
		if (tab === "finance" && hasPermission("finance:manage")) loadFinance();
		if (tab === "logs" && hasPermission("audit:read")) loadLogs();
	}, [
		tab,
		hasPermission,
		loadOverview,
		loadCustomers,
		customerSearch,
		customerRoleFilter,
		loadVerifications,
		loadServices,
		loadApiConfig,
		loadFinance,
		loadLogs
	]);
	const handleToggleCustomerStatus = async (c) => {
		const nextStatus = c.accountStatus === "active" ? "suspended" : "active";
		try {
			await apiRequest(`/api/admin/customers/${c.id}/status`, {
				method: "PATCH",
				body: JSON.stringify({ status: nextStatus })
			});
			setFeedback({
				kind: "success",
				text: `Customer ${c.email} marked as ${nextStatus}.`
			});
			await loadCustomers(customerSearch, customerRoleFilter);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Status update failed."
			});
		}
	};
	const openBalanceEditor = (c) => {
		setEditingBalanceTarget(c);
		setBalanceForm({
			mode: "credit",
			amountNaira: "",
			reason: ""
		});
	};
	const handleSaveBalanceAdjust = async (e) => {
		e.preventDefault();
		if (!editingBalanceTarget) return;
		const amt = Number(balanceForm.amountNaira);
		if (!Number.isFinite(amt) || amt < 0) {
			setFeedback({
				kind: "error",
				text: "Enter a valid Naira amount."
			});
			return;
		}
		setSavingBalance(true);
		try {
			const res = await apiRequest(`/api/admin/customers/${editingBalanceTarget.id}/wallet-adjust`, {
				method: "POST",
				body: JSON.stringify({
					mode: balanceForm.mode,
					amountNaira: amt,
					reason: balanceForm.reason.trim()
				})
			});
			setFeedback({
				kind: "success",
				text: res.message
			});
			setEditingBalanceTarget(null);
			await Promise.all([loadCustomers(customerSearch, customerRoleFilter), loadOverview()]);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not update wallet balance."
			});
		} finally {
			setSavingBalance(false);
		}
	};
	const handleViewCustomerTx = async (c) => {
		try {
			const data = await apiRequest(`/api/admin/customers/${c.id}/transactions`);
			setSelectedCustomerTx({
				email: c.email,
				items: data.transactions
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not load transactions."
			});
		}
	};
	const handleUpdateService = async (svc, patch) => {
		try {
			await apiRequest(`/api/admin/services/${svc.id}`, {
				method: "PATCH",
				body: JSON.stringify(patch)
			});
			setFeedback({
				kind: "success",
				text: `Updated ${svc.name}.`
			});
			await Promise.all([loadServices(), onRefreshPublicServices()]);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not update service."
			});
		}
	};
	const handleSaveApiConfig = async (e) => {
		e.preventDefault();
		try {
			const cleanedMappings = {};
			for (const [op, entry] of Object.entries(apiForm.endpointMappings)) {
				const trimmedPath = (entry?.path || "").trim();
				if (trimmedPath) cleanedMappings[op] = {
					path: trimmedPath,
					method: entry.method === "GET" ? "GET" : "POST",
					...entry.fieldMap ? { fieldMap: entry.fieldMap } : {}
				};
			}
			const res = await apiRequest("/api/admin/api-config", {
				method: "PUT",
				body: JSON.stringify({
					...apiForm,
					endpointMappings: cleanedMappings
				})
			});
			setFeedback({
				kind: "success",
				text: res.message
			});
			await Promise.all([loadApiConfig(), onRefreshPublicServices()]);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Failed to save API configuration."
			});
		}
	};
	const handleRunHealthCheck = async () => {
		try {
			const res = await apiRequest("/api/admin/api-config/health-check", { method: "POST" });
			setFeedback({
				kind: "success",
				text: `Health check (${res.health.status}): ${res.health.message}`
			});
			await loadApiConfig();
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Health check failed."
			});
		}
	};
	const handleProbeRoutes = async () => {
		setProbingRoutes(true);
		setProbeMessage(null);
		try {
			const cleanedMappings = {};
			for (const [op, entry] of Object.entries(apiForm.endpointMappings)) {
				const trimmedPath = (entry?.path || "").trim();
				if (trimmedPath.startsWith("/")) cleanedMappings[op] = {
					path: trimmedPath,
					method: entry.method === "GET" ? "GET" : "POST"
				};
			}
			const res = await apiRequest("/api/admin/api-config/probe-routes", {
				method: "POST",
				body: JSON.stringify({ endpointMappings: cleanedMappings })
			});
			setRouteProbeResults(res.results || {});
			const entries = Object.values(res.results || {});
			const missingCount = entries.filter((r) => r.state === "not_found").length;
			const errCount = entries.filter((r) => r.state === "error").length;
			const reachableCount = entries.filter((r) => r.state === "reachable").length;
			if (missingCount > 0 || errCount > 0) setProbeMessage({
				kind: "warning",
				text: `Checked ${entries.length} paths: ${reachableCount} reachable, ${missingCount} returned 404 Not Found, ${errCount} error(s). Copy exact paths from hubbu.com.ng/developer-api for any missing or failing rows.`
			});
			else setProbeMessage({
				kind: "success",
				text: `All ${reachableCount} checked path(s) responded on the provider host (no customer data or API key sent).`
			});
		} catch (err) {
			setProbeMessage({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to check mapped paths right now."
			});
		} finally {
			setProbingRoutes(false);
		}
	};
	const handleRefund = async (e) => {
		e.preventDefault();
		try {
			await apiRequest("/api/admin/finance/refund", {
				method: "POST",
				body: JSON.stringify(refundForm)
			});
			setRefundForm({
				verificationReference: "",
				reason: ""
			});
			setFeedback({
				kind: "success",
				text: "Refund issued atomically to customer wallet."
			});
			await loadFinance();
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Refund failed."
			});
		}
	};
	const handleBack = import_react.useCallback(() => {
		if (mobileNavOpen) {
			setMobileNavOpen(false);
			return true;
		}
		if (editingBalanceTarget) {
			setEditingBalanceTarget(null);
			return true;
		}
		if (selectedCustomerTx) {
			setSelectedCustomerTx(null);
			return true;
		}
		if (tabHistory.length > 0) {
			const prev = tabHistory[tabHistory.length - 1];
			setTabHistory((h) => h.slice(0, -1));
			setTab(prev);
			return true;
		}
		if (tab !== "overview") {
			setTab("overview");
			return true;
		}
		return false;
	}, [
		mobileNavOpen,
		editingBalanceTarget,
		selectedCustomerTx,
		tabHistory,
		tab
	]);
	import_react.useEffect(() => {
		if (!registerBackHandler) return;
		registerBackHandler(handleBack);
		return () => registerBackHandler(null);
	}, [registerBackHandler, handleBack]);
	const handleExportCsv = async () => {
		try {
			await downloadAuthenticatedFile("/api/admin/finance/export.csv", "smartvarfy-financial-report.csv");
			setFeedback({
				kind: "success",
				text: "Financial CSV report downloaded."
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Export failed."
			});
		}
	};
	const navItems = [
		{
			id: "overview",
			label: "Overview",
			permission: "overview:read",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(ChartColumn, { className: "w-4 h-4" })
		},
		{
			id: "customers",
			label: "Accounts & Balances",
			permission: "customers:manage",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(Users, { className: "w-4 h-4" })
		},
		{
			id: "verifications",
			label: "Verifications",
			permission: "verifications:read",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(FileSearch, { className: "w-4 h-4" })
		},
		{
			id: "pricing",
			label: "Services & Pricing",
			permission: "pricing:manage",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(SlidersHorizontal, { className: "w-4 h-4" })
		},
		{
			id: "api",
			label: "API Management",
			permission: "api_config:manage",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "w-4 h-4" })
		},
		{
			id: "megadata4u",
			label: "Virtual Purchases",
			permission: "api_config:manage",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(Activity, { className: "w-4 h-4" })
		},
		{
			id: "optimizer",
			label: "Site Optimizer",
			permission: "api_config:manage",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(Gauge, { className: "w-4 h-4" })
		},
		{
			id: "finance",
			label: "Finance & Reports",
			permission: "finance:manage",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(Wallet, { className: "w-4 h-4" })
		},
		{
			id: "logs",
			label: "Audit & API Logs",
			permission: "audit:read",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(Activity, { className: "w-4 h-4" })
		},
		{
			id: "admins",
			label: "Admins & Roles",
			permission: "admins:manage",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(UserCog, { className: "w-4 h-4" })
		}
	].filter((item) => hasPermission(item.permission));
	import_react.useEffect(() => {
		if (navItems.length > 0 && !navItems.some((n) => n.id === tab)) setTab(navItems[0].id);
	}, [navItems, tab]);
	const Sidebar = /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "flex flex-col h-full bg-[#083D1F] text-white",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "h-16 px-5 flex items-center justify-between border-b border-white/10",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(BrandMark, { tone: "dark" }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => setMobileNavOpen(false),
					className: "lg:hidden p-1 text-emerald-200",
					children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-5 h-5" })
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "px-5 py-4 border-b border-white/10",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-xs text-emerald-300 font-medium",
					children: user.admin?.roleName || "Administrator"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "mt-0.5 text-sm font-medium text-white truncate",
					children: user.fullName
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("nav", {
				className: "flex-1 p-3 space-y-1 overflow-y-auto",
				children: [navItems.map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: () => {
						navigateTab(item.id);
						setMobileNavOpen(false);
					},
					className: `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${tab === item.id ? "bg-white/15 text-white" : "text-emerald-100/85 hover:bg-white/10 hover:text-white"}`,
					children: [item.icon, /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: item.label })]
				}, item.id)), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: onSwitchToCustomer,
					className: "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-100 hover:bg-white/10 mt-3 pt-3 border-t border-white/10 text-left",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "w-4 h-4 text-emerald-300" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Customer View" })]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "p-4 border-t border-white/10",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: onLogout,
					className: "w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-white/15 text-xs font-medium text-emerald-100 hover:text-white hover:bg-white/10",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(LogOut, { className: "w-3.5 h-3.5" }), "Sign Out"]
				})
			})
		]
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "min-h-screen bg-[#F3F6F4] flex",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("aside", {
				className: "hidden lg:block w-64 shrink-0 sticky top-0 h-screen",
				children: Sidebar
			}),
			mobileNavOpen && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "fixed inset-0 z-50 lg:hidden flex",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "w-72 max-w-[85vw] h-full shadow-2xl",
					children: Sidebar
				}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => setMobileNavOpen(false),
					className: "flex-1 bg-slate-950/60",
					"aria-label": "Close menu"
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex-1 min-w-0 flex flex-col",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("header", {
					className: "sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2.5",
						children: [tab !== "overview" ? /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: handleBack,
							"aria-label": "Go back",
							className: "inline-flex items-center gap-1 px-2.5 py-2 -ml-2 rounded-lg text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1] min-h-[40px]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-4 h-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "hidden sm:inline",
								children: "Back"
							})]
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setMobileNavOpen(true),
							className: "lg:hidden p-2 -ml-2 text-slate-600",
							"aria-label": "Open menu",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(Menu, { className: "w-5 h-5" })
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("h1", {
							className: "font-display text-lg font-bold text-[#083D1F]",
							children: ["Admin · ", navItems.find((n) => n.id === tab)?.label]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-3 shrink-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(NotificationBellMenu, {
							serverNotifications: adminNotifications,
							onMarkServerRead: handleMarkAdminNotificationsRead,
							onRefreshServer: loadAdminNotifications,
							footerLabel: "Manage Low-Balance Alerts",
							onFooterClick: () => navigateTab("megadata4u")
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "hidden sm:inline text-xs font-mono text-slate-600 whitespace-nowrap",
							children: ["Mode: ", overview.providerEnvironment.toUpperCase()]
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("main", {
					className: "flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6",
					children: [
						tab === "megadata4u" && hasPermission("api_config:manage") && /* @__PURE__ */ import_jsx_runtime.jsx(Megadata4uAdminPanel, {}),
						tab === "optimizer" && hasPermission("api_config:manage") && /* @__PURE__ */ import_jsx_runtime.jsx(SiteOptimizerPanel, {}),
						tab === "admins" && hasPermission("admins:manage") && /* @__PURE__ */ import_jsx_runtime.jsx(AdminTeamPanel, {
							currentUserId: user.id,
							currentUserPermissions: user.admin?.roleName === "Super Admin" && !adminPerms.includes("admins:manage") ? [...adminPerms, "admins:manage"] : adminPerms
						}),
						tab === "overview" && hasPermission("overview:read") && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-6",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-1 sm:grid-cols-3 gap-4",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-xl bg-[#083D1F] text-white p-4",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs text-slate-400",
													children: "Verification Revenue"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-semibold tabular-nums",
													children: formatNaira(overview.revenueKobo)
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1 text-xs text-slate-400",
													children: "Verified checks settled"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-xl bg-white border border-slate-200 p-4",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs text-slate-500",
													children: "Registered Customers"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-semibold text-[#083D1F] tabular-nums",
													children: overview.totalCustomers
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-1 text-xs text-slate-500",
													children: [
														overview.activeCustomers,
														" active · ",
														overview.suspendedCustomers,
														" suspended"
													]
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-xl bg-white border border-slate-200 p-4",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs text-slate-500",
													children: "Verified Wallet Funding"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums",
													children: formatNaira(overview.totalFundedKobo)
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-1 text-xs text-slate-500",
													children: ["Liability: ", formatNaira(overview.totalWalletLiabilityKobo)]
												})
											]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-2 lg:grid-cols-4 gap-3",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => {
												setVerStatus("all");
												navigateTab("verifications");
											},
											className: "rounded-xl bg-white border border-slate-200 hover:border-[#0D5C2F] hover:shadow-sm p-4 text-left transition-all",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs font-medium text-slate-500",
													children: "Total Verifications"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-semibold text-[#083D1F] tabular-nums",
													children: overview.totalVerifications
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1 text-[11px] font-semibold text-[#0D5C2F]",
													children: "View all →"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => {
												setVerStatus("pending");
												navigateTab("verifications");
											},
											className: "rounded-xl bg-white border border-slate-200 hover:border-amber-500 hover:shadow-sm p-4 text-left transition-all",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs font-medium text-slate-500",
													children: "Pending Verifications"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-semibold text-amber-700 tabular-nums",
													children: overview.pending
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1 text-[11px] font-semibold text-amber-700",
													children: "Review & approve →"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => {
												setVerStatus("succeeded");
												navigateTab("verifications");
											},
											className: "rounded-xl bg-white border border-slate-200 hover:border-emerald-600 hover:shadow-sm p-4 text-left transition-all",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs font-medium text-slate-500",
													children: "Successful Verifications"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums",
													children: overview.succeeded
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1 text-[11px] font-semibold text-emerald-700",
													children: "View passed →"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => {
												setVerStatus("failed");
												navigateTab("verifications");
											},
											className: "rounded-xl bg-white border border-slate-200 hover:border-red-400 hover:shadow-sm p-4 text-left transition-all",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs font-medium text-slate-500",
													children: "Failed Verifications"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-semibold text-red-700 tabular-nums",
													children: overview.failed
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1 text-[11px] font-semibold text-red-700",
													children: "View failed →"
												})
											]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl bg-white border border-slate-200 p-6",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
										className: "font-display text-base font-semibold text-[#083D1F]",
										children: "Daily Verification Activity (Last 14 Days)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "h-72 mt-4",
										children: dailySeries.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "h-full flex items-center justify-center text-sm text-slate-500",
											children: "Activity chart populates once verification requests are processed."
										}) : /* @__PURE__ */ import_jsx_runtime.jsx(ResponsiveContainer, {
											width: "100%",
											height: "100%",
											children: /* @__PURE__ */ import_jsx_runtime.jsxs(AreaChart, {
												data: dailySeries,
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx(CartesianGrid, {
														strokeDasharray: "3 3",
														stroke: "#E2E8F0"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx(XAxis, {
														dataKey: "day",
														tick: {
															fontSize: 11,
															fill: "#64748B"
														}
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx(YAxis, {
														allowDecimals: false,
														tick: {
															fontSize: 11,
															fill: "#64748B"
														}
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx(Tooltip, {}),
													/* @__PURE__ */ import_jsx_runtime.jsx(Area, {
														type: "monotone",
														dataKey: "total",
														name: "Total Requests",
														stroke: "#083D1F",
														fill: "#083D1F",
														fillOpacity: .08
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx(Area, {
														type: "monotone",
														dataKey: "succeeded",
														name: "Succeeded",
														stroke: "#059669",
														fill: "#059669",
														fillOpacity: .18
													})
												]
											})
										})
									})]
								})
							]
						}),
						tab === "customers" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "relative flex-1 min-w-[220px] max-w-sm",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, { className: "w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: customerSearch,
											onChange: (e) => setCustomerSearch(e.target.value),
											placeholder: "Search name, email, or phone…",
											className: "w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "flex items-center gap-1 p-1 rounded-lg bg-slate-200/80 text-xs font-semibold",
										children: [
											{
												id: "all",
												label: "All Accounts"
											},
											{
												id: "customer",
												label: "Customers"
											},
											{
												id: "admin",
												label: "Admins"
											}
										].map((opt) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setCustomerRoleFilter(opt.id),
											className: `px-3 py-1.5 rounded-md transition-colors ${customerRoleFilter === opt.id ? "bg-white text-[#083D1F] shadow-sm" : "text-slate-600 hover:text-[#083D1F]"}`,
											children: opt.label
										}, opt.id))
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "rounded-xl bg-white border border-slate-200 overflow-x-auto",
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
										className: "w-full text-left border-collapse text-sm",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
											className: "border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("th", {
													className: "py-3 px-4",
													children: "Account Holder"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("th", {
													className: "py-3 px-4",
													children: "Role"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("th", {
													className: "py-3 px-4",
													children: "Status"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("th", {
													className: "py-3 px-4 text-right",
													children: "Coin / Wallet Balance"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("th", {
													className: "py-3 px-4 text-right",
													children: "Total Spent"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("th", {
													className: "py-3 px-4 text-right",
													children: "Actions"
												})
											]
										}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
											className: "divide-y divide-slate-100",
											children: customers.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("tr", { children: /* @__PURE__ */ import_jsx_runtime.jsx("td", {
												colSpan: 6,
												className: "py-8 text-center text-slate-500",
												children: "No matching accounts found."
											}) }) : customers.map((c) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
												className: "hover:bg-slate-50",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
														className: "py-3 px-4",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
															className: "font-medium text-slate-900",
															children: c.fullName
														}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
															className: "text-xs text-slate-500",
															children: [c.email, c.phone ? ` · ${c.phone}` : ""]
														})]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4",
														children: /* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: `inline-block text-[11px] font-semibold uppercase tracking-wide ${c.accountRole === "admin" ? "text-[#0D5C2F]" : "text-slate-600"}`,
															children: c.accountRole === "admin" ? "Admin" : "Customer"
														})
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4",
														children: /* @__PURE__ */ import_jsx_runtime.jsx(StatusText, { status: c.accountStatus })
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4 text-right font-mono text-sm font-semibold text-[#083D1F] tabular-nums",
														children: formatNaira(c.balanceKobo)
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums",
														children: formatNaira(c.totalSpentKobo)
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
														className: "py-3 px-4 text-right whitespace-nowrap space-x-2",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsx("button", {
																type: "button",
																onClick: () => openBalanceEditor(c),
																className: "inline-flex items-center px-2.5 py-1 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] text-white text-xs font-semibold",
																children: "Edit Balance"
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("button", {
																type: "button",
																onClick: () => handleViewCustomerTx(c),
																className: "text-xs font-medium text-slate-700 hover:underline",
																children: "History"
															}),
															c.accountRole !== "admin" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
																type: "button",
																onClick: () => handleToggleCustomerStatus(c),
																className: `text-xs font-medium hover:underline ${c.accountStatus === "active" ? "text-red-700" : "text-emerald-700"}`,
																children: c.accountStatus === "active" ? "Suspend" : "Activate"
															})
														]
													})
												]
											}, c.id))
										})]
									})
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
									onSubmit: handleSendAdminMessage,
									className: "rounded-xl bg-white border border-slate-200 p-5 space-y-3.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
											className: "font-display text-sm font-bold text-[#083D1F]",
											children: "Send Message to Customer Bell"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-xs text-slate-500 mt-0.5",
											children: "Messages sent here appear directly inside customers' Notification Bell alongside deposit notifications."
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
													className: "space-y-1 text-xs",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-semibold text-slate-700",
														children: "Recipient"
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
														value: adminMsgForm.target,
														onChange: (e) => setAdminMsgForm((p) => ({
															...p,
															target: e.target.value
														})),
														className: "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "all",
															children: "All Customers"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "single",
															children: "Single Customer"
														})]
													})]
												}),
												adminMsgForm.target === "single" ? /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
													className: "space-y-1 text-xs",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-semibold text-slate-700",
														children: "Select Customer"
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
														required: true,
														value: adminMsgForm.userId,
														onChange: (e) => setAdminMsgForm((p) => ({
															...p,
															userId: e.target.value
														})),
														className: "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "",
															children: "Choose account…"
														}), customers.filter((c) => c.accountRole === "customer").map((c) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
															value: String(c.id),
															children: [
																c.fullName,
																" (",
																c.email,
																")"
															]
														}, c.id))]
													})]
												}) : /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
													className: "space-y-1 text-xs",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-semibold text-slate-700",
														children: "Notice Style"
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
														value: adminMsgForm.type,
														onChange: (e) => setAdminMsgForm((p) => ({
															...p,
															type: e.target.value
														})),
														className: "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsx("option", {
																value: "info",
																children: "Announcement (Info)"
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("option", {
																value: "success",
																children: "Good News (Success)"
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("option", {
																value: "warning",
																children: "Important (Warning)"
															})
														]
													})]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
													className: "space-y-1 text-xs",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-semibold text-slate-700",
														children: "Title"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "text",
														required: true,
														minLength: 2,
														maxLength: 100,
														placeholder: "e.g. Weekend Maintenance Notice",
														value: adminMsgForm.title,
														onChange: (e) => setAdminMsgForm((p) => ({
															...p,
															title: e.target.value
														})),
														className: "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
													})]
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
											className: "block space-y-1 text-xs",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-semibold text-slate-700",
												children: "Message"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
												required: true,
												minLength: 4,
												maxLength: 600,
												rows: 2,
												placeholder: "Write the message customers should see when they open their notification bell…",
												value: adminMsgForm.message,
												onChange: (e) => setAdminMsgForm((p) => ({
													...p,
													message: e.target.value
												})),
												className: "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("div", { children: /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "submit",
											disabled: sendingAdminMsg,
											className: "rounded-lg bg-[#0D5C2F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083D1F] disabled:opacity-60",
											children: sendingAdminMsg ? "Sending…" : "Send Message"
										}) })
									]
								}),
								editingBalanceTarget && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4",
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
										onSubmit: handleSaveBalanceAdjust,
										className: "w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "bg-[#083D1F] px-5 py-4 text-white flex items-center justify-between",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "font-display text-base font-bold",
												children: "Edit Wallet Balance"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-xs text-emerald-200 truncate",
												children: editingBalanceTarget.email
											})] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => setEditingBalanceTarget(null),
												"aria-label": "Close",
												className: "p-1 text-emerald-100 hover:text-white",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-4 h-4" })
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "p-5 space-y-4",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] px-4 py-3 flex items-center justify-between",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "text-xs font-medium text-[#083D1F]",
														children: "Current Balance"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-mono text-lg font-bold text-[#0D5C2F] tabular-nums",
														children: formatNaira(editingBalanceTarget.balanceKobo)
													})]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-semibold text-slate-700 mb-1.5",
													children: "Action"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
													className: "grid grid-cols-3 gap-2",
													children: [
														{
															id: "credit",
															label: "Add (+)"
														},
														{
															id: "debit",
															label: "Deduct (−)"
														},
														{
															id: "set",
															label: "Set Exact"
														}
													].map((m) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: () => setBalanceForm((p) => ({
															...p,
															mode: m.id
														})),
														className: `py-2 rounded-lg text-xs font-semibold border transition-colors ${balanceForm.mode === m.id ? "bg-[#0D5C2F] text-white border-[#0D5C2F]" : "bg-white text-slate-700 border-slate-300 hover:border-[#0D5C2F]"}`,
														children: m.label
													}, m.id))
												})] }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-semibold text-slate-700 mb-1",
													children: balanceForm.mode === "set" ? "New Exact Balance (₦)" : "Amount (₦)"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "number",
													required: true,
													min: 0,
													max: 5e7,
													step: "0.01",
													placeholder: "e.g. 5000",
													value: balanceForm.amountNaira,
													onChange: (e) => setBalanceForm((p) => ({
														...p,
														amountNaira: e.target.value
													})),
													className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
												})] }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-semibold text-slate-700 mb-1",
													children: "Reason (Saved in Audit Log)"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "text",
													required: true,
													minLength: 3,
													maxLength: 200,
													placeholder: "e.g. Manual bank transfer credit",
													value: balanceForm.reason,
													onChange: (e) => setBalanceForm((p) => ({
														...p,
														reason: e.target.value
													})),
													className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0D5C2F] focus:outline-none"
												})] }),
												balanceForm.amountNaira !== "" && Number.isFinite(Number(balanceForm.amountNaira)) && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "text-xs text-slate-600",
													children: [
														"New balance preview:",
														" ",
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-mono font-bold text-[#083D1F] tabular-nums",
															children: formatNaira(balanceForm.mode === "credit" ? editingBalanceTarget.balanceKobo + Math.round(Number(balanceForm.amountNaira) * 100) : balanceForm.mode === "debit" ? Math.max(0, editingBalanceTarget.balanceKobo - Math.round(Number(balanceForm.amountNaira) * 100)) : Math.round(Number(balanceForm.amountNaira) * 100))
														})
													]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex justify-end gap-2 pt-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: () => setEditingBalanceTarget(null),
														className: "px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50",
														children: "Cancel"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "submit",
														disabled: savingBalance,
														className: "px-5 py-2 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-xs font-semibold text-white",
														children: savingBalance ? "Saving…" : "Update Balance"
													})]
												})
											]
										})]
									})
								}),
								selectedCustomerTx && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl bg-white border border-slate-200 p-5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between mb-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
											className: "font-display text-sm font-semibold",
											children: ["Transactions · ", selectedCustomerTx.email]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setSelectedCustomerTx(null),
											className: "text-xs text-slate-500 hover:text-slate-900",
											children: "Close"
										})]
									}), selectedCustomerTx.items.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-slate-500",
										children: "No transactions yet."
									}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "divide-y divide-slate-100 text-xs",
										children: selectedCustomerTx.items.map((t) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "py-2 flex justify-between gap-4",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
												t.description,
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "font-mono text-slate-400",
													children: [
														"(",
														t.reference,
														")"
													]
												})
											] }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono font-semibold tabular-nums",
												children: [t.type === "debit" ? "−" : "+", formatNaira(t.amountKobo)]
											})]
										}, t.reference))
									})]
								})
							]
						}),
						tab === "verifications" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap gap-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: verSearch,
										onChange: (e) => setVerSearch(e.target.value),
										placeholder: "Search reference or customer email…",
										className: "rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm min-w-[220px]"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: verCategory,
										onChange: (e) => setVerCategory(e.target.value),
										className: "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "ALL",
												children: "All Categories"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "NIN",
												children: "NIN"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "BVN",
												children: "BVN"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "CAC",
												children: "CAC"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "MODIFICATION",
												children: "Modifications"
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: verStatus,
										onChange: (e) => setVerStatus(e.target.value),
										className: "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "all",
												children: "All Statuses"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "pending",
												children: "Pending / Needs Review"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "succeeded",
												children: "Verified / Succeeded"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "failed",
												children: "Failed"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: "needs_reconciliation",
												children: "Needs Status Check"
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: loadVerifications,
										className: "px-4 py-2 rounded-lg bg-[#083D1F] text-white text-xs font-semibold",
										children: "Apply"
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "rounded-xl bg-white border border-slate-200 overflow-x-auto",
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
									className: "w-full text-left border-collapse text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
										className: "border-b border-slate-200 bg-slate-50 text-slate-500 font-medium",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "py-3 px-4",
												children: "Reference"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "py-3 px-4",
												children: "Customer"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "py-3 px-4",
												children: "Service"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "py-3 px-4",
												children: "Masked ID"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "py-3 px-4",
												children: "Provider Status"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "py-3 px-4",
												children: "Status"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "py-3 px-4 text-right",
												children: "Fee"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("th", {
												className: "py-3 px-4 text-right",
												children: "Action"
											})
										]
									}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
										className: "divide-y divide-slate-100",
										children: verifications.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("tr", { children: /* @__PURE__ */ import_jsx_runtime.jsx("td", {
											colSpan: 8,
											className: "py-8 text-center text-slate-500",
											children: "No matching verification requests."
										}) }) : verifications.map((v) => {
											const isPending = v.status === "pending" || v.status === "processing" || v.status === "needs_reconciliation";
											return /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
												className: "hover:bg-slate-50",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4 font-mono whitespace-nowrap",
														children: v.reference
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4",
														children: v.customerEmail
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4 font-medium text-slate-900",
														children: v.serviceName
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4 font-mono tabular-nums",
														children: v.maskedIdentifier
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4 font-mono text-slate-600",
														children: v.providerStatus || "—"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4",
														children: /* @__PURE__ */ import_jsx_runtime.jsx(StatusText, { status: v.status })
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4 text-right font-mono font-semibold tabular-nums",
														children: formatNaira(v.amountChargedKobo)
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-3 px-4 text-right whitespace-nowrap",
														children: isPending ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
															className: "inline-flex items-center gap-1.5",
															children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
																type: "button",
																onClick: () => void handleResolveVerification(v.reference, "approve"),
																className: "rounded-md bg-[#0D5C2F] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#083D1F]",
																children: "Approve"
															}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
																type: "button",
																onClick: () => void handleResolveVerification(v.reference, "fail"),
																className: "rounded-md border border-red-300 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100",
																children: "Fail"
															})]
														}) : /* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "text-[11px] text-slate-400",
															children: "Settled"
														})
													})
												]
											}, v.reference);
										})
									})]
								})
							})]
						}),
						tab === "pricing" && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "space-y-4",
							children: services.map((svc) => /* @__PURE__ */ import_jsx_runtime.jsx(ServicePriceEditor, {
								service: svc,
								onSave: handleUpdateService
							}, svc.id))
						}),
						tab === "api" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-1 lg:grid-cols-12 gap-6",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: handleSaveApiConfig,
								className: "lg:col-span-8 space-y-6",
								children: [
									apiConfig && apiConfig.configuredEnvironment !== "mock" && !apiConfig.hasApiKey && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-xl bg-amber-50 border border-amber-300 p-4 text-xs text-amber-950 space-y-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-bold text-amber-950",
											children: [
												"Hubbu API Key Missing in ",
												apiConfig.configuredEnvironment.toUpperCase(),
												" Mode"
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", { children: "No active Hubbu API key is currently stored in the database or server environment, so live submissions will not reach Hubbu until you paste and save your key below." })]
									}),
									apiConfig && (apiConfig.paystackKeyNeedsResave || apiConfig.apiKeyNeedsResave || apiConfig.encryptionKeyConfigured === false) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-900 space-y-1.5",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "font-bold text-red-950",
												children: "Action Required: Keep API & Paystack Keys Permanent Across Restarts"
											}),
											apiConfig.encryptionKeyConfigured === false && /* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono font-semibold",
													children: "ENCRYPTION_KEY"
												}),
												" is not set in ",
												/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Settings → Secrets" }),
												". Without it, encrypted Hubbu and Paystack keys saved here reset every time the server restarts (which stops Paystack deposits from crediting automatically)."
											] }),
											(apiConfig.paystackKeyNeedsResave || apiConfig.apiKeyNeedsResave) && /* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
												"After setting a permanent ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono font-semibold",
													children: "ENCRYPTION_KEY"
												}),
												" (32+ random characters) in Secrets, re-paste",
												" ",
												apiConfig.paystackKeyNeedsResave ? /* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "your Paystack Secret Key" }) : null,
												apiConfig.paystackKeyNeedsResave && apiConfig.apiKeyNeedsResave ? " and " : null,
												apiConfig.apiKeyNeedsResave ? /* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "your Hubbu API Key" }) : null,
												" below and click Save (or add ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono font-semibold",
													children: "PAYSTACK_SECRET_KEY"
												}),
												" / ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono font-semibold",
													children: "API_SECRET_KEY"
												}),
												" in Secrets)."
											] })
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-xl bg-white border border-slate-200 p-6 space-y-4",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "pb-3 border-b border-slate-200",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
													className: "font-display text-lg font-bold text-[#083D1F]",
													children: "1. Hubbu Verification API"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1 text-xs text-slate-600",
													children: "Enter your single Hubbu API key and endpoint paths once. Every verification service on the website (NIN, BVN, CAC, and Modifications) automatically routes through this connection. Keys are encrypted with AES-256-GCM and never shown again after saving."
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-medium text-slate-700 mb-1",
													children: "Provider"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "text",
													readOnly: true,
													value: "Hubbu",
													className: "w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800"
												})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-medium text-slate-700 mb-1",
													children: "Environment"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
													value: apiForm.environment,
													onChange: (e) => setApiForm((p) => ({
														...p,
														environment: e.target.value
													})),
													className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "mock",
															children: "Mock Testing Mode"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "sandbox",
															children: "Hubbu Sandbox"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "live",
															children: "Hubbu Live Production"
														})
													]
												})] })]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-xs font-medium text-slate-700 mb-1",
												children: "Hubbu API Base URL (HTTPS only)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "url",
												placeholder: "https://hubbu.com.ng/api/v1",
												value: apiForm.baseUrl,
												onChange: (e) => setApiForm((p) => ({
													...p,
													baseUrl: e.target.value
												})),
												className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: "block text-xs font-medium text-slate-700 mb-1",
												children: [
													"Hubbu API Key (Stored: ",
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-mono",
														children: apiConfig?.apiKeyMasked || "Not configured"
													}),
													")"
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "password",
												placeholder: "Paste your Hubbu API key (leave blank to keep saved key)",
												value: apiForm.apiSecretKey,
												onChange: (e) => setApiForm((p) => ({
													...p,
													apiSecretKey: e.target.value
												})),
												className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-medium text-slate-700 mb-1",
													children: "Authentication Header Format"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
													value: apiForm.authHeaderType,
													onChange: (e) => setApiForm((p) => ({
														...p,
														authHeaderType: e.target.value
													})),
													className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "bearer",
															children: "Authorization: Bearer <key>"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "x-api-key",
															children: "X-API-KEY: <key>"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "api-key",
															children: "api-key: <key>"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "custom",
															children: "Custom Header Name"
														})
													]
												})] }), apiForm.authHeaderType === "custom" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-medium text-slate-700 mb-1",
													children: "Custom Header Name"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "text",
													placeholder: "e.g. X-Hubbu-Key",
													value: apiForm.authHeaderName,
													onChange: (e) => setApiForm((p) => ({
														...p,
														authHeaderName: e.target.value
													})),
													className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
												})] })]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "pt-3 border-t border-slate-200 space-y-3",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "flex flex-wrap items-start justify-between gap-3",
														children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
															className: "max-w-xl",
															children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
																className: "font-display text-sm font-semibold text-[#083D1F]",
																children: "Hubbu Service Routing Paths"
															}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
																className: "mt-0.5 text-xs text-slate-600",
																children: [
																	"Confirmed live on ",
																	/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																		className: "font-mono",
																		children: "hubbu.com.ng/api/v1"
																	}),
																	": ",
																	/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																		className: "font-mono",
																		children: "/balance"
																	}),
																	", ",
																	/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																		className: "font-mono",
																		children: "/nin/verify"
																	}),
																	", and ",
																	/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																		className: "font-mono",
																		children: "/bvn/verify"
																	}),
																	". Copy exact paths for Personalization, IPE Clearance, NIN Validation, Modifications, BVN Retrieve/Match, and CAC from your logged-in ",
																	/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																		className: "font-mono",
																		children: "hubbu.com.ng/developer-api"
																	}),
																	" dashboard."
																]
															})]
														}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
															type: "button",
															disabled: probingRoutes,
															onClick: () => void handleProbeRoutes(),
															className: "px-3.5 py-2 rounded-lg border border-[#0D5C2F] text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1] disabled:opacity-60 whitespace-nowrap",
															children: probingRoutes ? "Checking Paths…" : "Check Mapped Paths"
														})]
													}),
													probeMessage && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
														className: `rounded-lg border px-3 py-2 text-xs ${probeMessage.kind === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-900" : probeMessage.kind === "warning" ? "bg-amber-50 border-amber-200 text-amber-950" : "bg-red-50 border-red-200 text-red-900"}`,
														children: probeMessage.text
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("div", {
														className: "space-y-2.5",
														children: MAPPABLE_OPERATIONS.map((op) => {
															const current = apiForm.endpointMappings[op.key] || {
																path: "",
																method: "POST"
															};
															const isMapped = Boolean(current.path?.trim().startsWith("/"));
															const probe = routeProbeResults[op.key];
															return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
																className: "space-y-1",
																children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
																	className: "grid grid-cols-1 sm:grid-cols-12 gap-2 items-center",
																	children: [
																		/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
																			className: "sm:col-span-4 min-w-0",
																			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
																				className: "text-xs font-medium text-slate-900 truncate flex items-center gap-1.5",
																				children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { className: `inline-block h-2 w-2 rounded-full shrink-0 ${probe?.state === "not_found" || probe?.state === "error" ? "bg-red-500" : probe?.state === "reachable" || isMapped ? "bg-emerald-600" : "bg-amber-400"}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
																					className: "truncate",
																					children: op.label
																				})]
																			}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
																				className: "font-mono text-[11px] text-slate-500 pl-3.5 flex flex-wrap items-center gap-1.5",
																				children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: op.key }), probe ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
																					className: `font-sans font-semibold text-[10px] ${probe.state === "reachable" ? "text-emerald-700" : probe.state === "not_found" ? "text-red-700" : "text-amber-700"}`,
																					children: ["· ", probe.state === "reachable" ? "Reachable" : probe.state === "not_found" ? "404 Not Found" : "Error"]
																				}) : !isMapped ? /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "· unmapped" }) : null]
																			})]
																		}),
																		/* @__PURE__ */ import_jsx_runtime.jsx("div", {
																			className: "sm:col-span-2",
																			children: /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
																				"aria-label": `${op.label} HTTP method`,
																				value: current.method || "POST",
																				onChange: (e) => setApiForm((p) => ({
																					...p,
																					endpointMappings: {
																						...p.endpointMappings,
																						[op.key]: {
																							...current,
																							method: e.target.value === "GET" ? "GET" : "POST"
																						}
																					}
																				})),
																				className: "w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs bg-white",
																				children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
																					value: "POST",
																					children: "POST"
																				}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
																					value: "GET",
																					children: "GET"
																				})]
																			})
																		}),
																		/* @__PURE__ */ import_jsx_runtime.jsx("div", {
																			className: "sm:col-span-6",
																			children: /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																				type: "text",
																				"aria-label": `${op.label} endpoint path`,
																				placeholder: op.hint,
																				value: current.path || "",
																				onChange: (e) => setApiForm((p) => ({
																					...p,
																					endpointMappings: {
																						...p.endpointMappings,
																						[op.key]: {
																							...current,
																							method: current.method || "POST",
																							path: e.target.value
																						}
																					}
																				})),
																				className: "w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
																			})
																		})
																	]
																}), probe && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
																	className: `text-[11px] pl-3.5 ${probe.state === "reachable" ? "text-emerald-700" : probe.state === "not_found" ? "text-red-700" : "text-amber-700"}`,
																	children: probe.note
																})]
															}, op.key);
														})
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-medium text-slate-700 mb-1",
													children: "Request Timeout (ms)"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "number",
													min: 3e3,
													max: 3e4,
													value: apiForm.timeoutMs,
													onChange: (e) => setApiForm((p) => ({
														...p,
														timeoutMs: Number(e.target.value)
													})),
													className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
												})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-medium text-slate-700 mb-1",
													children: "Safe Retries"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "number",
													min: 0,
													max: 2,
													value: apiForm.maxRetries,
													onChange: (e) => setApiForm((p) => ({
														...p,
														maxRetries: Number(e.target.value)
													})),
													className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
												})] })]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: "flex items-center gap-2 text-xs text-slate-700",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "checkbox",
													checked: apiForm.isEnabled,
													onChange: (e) => setApiForm((p) => ({
														...p,
														isEnabled: e.target.checked
													}))
												}), "Enable Hubbu verification services for customers"]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-xl bg-white border border-slate-200 p-6 space-y-4",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "pb-3 border-b border-slate-200",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
													className: "font-display text-lg font-bold text-[#083D1F]",
													children: "2. Paystack Wallet Payments"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-1 text-xs text-slate-600",
													children: [
														"Paystack is the sole payment gateway for funding customer NGN wallets. Paste your Paystack Secret Key (",
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-mono",
															children: "sk_test_..."
														}),
														" or ",
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-mono",
															children: "sk_live_..."
														}),
														") to enable real checkout and automatic HMAC-SHA512 webhook verification."
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: "block text-xs font-medium text-slate-700 mb-1",
												children: [
													"Paystack Secret Key (Stored: ",
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-mono",
														children: apiConfig?.paystackKeyMasked || "Not configured"
													}),
													")"
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "password",
												placeholder: "sk_live_... or sk_test_... (leave blank to keep saved key)",
												value: apiForm.paystackSecretKey,
												onChange: (e) => setApiForm((p) => ({
													...p,
													paystackSecretKey: e.target.value
												})),
												className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-xs font-medium text-slate-700 mb-1",
												children: "Paystack Webhook URL (Paste in Paystack Dashboard)"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex gap-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "text",
													readOnly: true,
													value: apiConfig?.paystackWebhookUrl || `${window.location.origin}/api/webhooks/payments`,
													className: "flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => {
														const url = apiConfig?.paystackWebhookUrl || `${window.location.origin}/api/webhooks/payments`;
														navigator.clipboard?.writeText(url);
														setFeedback({
															kind: "success",
															text: "Paystack webhook URL copied."
														});
													},
													className: "px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap",
													children: "Copy URL"
												})]
											})] })
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap gap-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "submit",
											className: "px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-xs font-semibold text-white",
											children: "Save Hubbu & Paystack Settings"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: handleRunHealthCheck,
											className: "px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50",
											children: "Run Health Check"
										})]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "lg:col-span-4 space-y-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl bg-white border border-slate-200 p-5 space-y-3 text-xs",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "font-display text-sm font-semibold text-[#083D1F]",
												children: "Hubbu Connection"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												disabled: checkingBalance,
												onClick: loadHubbuBalance,
												className: "px-2.5 py-1 rounded-md border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60",
												children: checkingBalance ? "Checking…" : "Check Balance"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-mono font-semibold text-slate-900",
											children: apiConfig?.lastHealthStatus || "mock_mode"
										}),
										hubbuBalance && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: `rounded-lg p-3 border text-xs ${!hubbuBalance.ok ? "bg-red-50 border-red-200 text-red-900" : hubbuBalance.balance !== null && hubbuBalance.balance < 200 ? "bg-amber-50 border-amber-200 text-amber-950" : "bg-emerald-50 border-emerald-200 text-emerald-950"}`,
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-semibold",
												children: [
													"Live Hubbu Wallet:",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-mono",
														children: hubbuBalance.balance !== null ? `${hubbuBalance.currency} ${hubbuBalance.balance.toLocaleString("en-NG", { minimumFractionDigits: 2 })}` : hubbuBalance.ok ? `Connected (HTTP ${hubbuBalance.httpStatus})` : "Unavailable"
													})
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-1 leading-snug opacity-90",
												children: hubbuBalance.message
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-slate-600 leading-relaxed",
											children: apiConfig?.lastHealthMessage
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "pt-2 border-t border-slate-100 text-slate-500",
											children: ["Mapped Hubbu paths: ", /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono font-semibold text-slate-900",
												children: [
													Object.values(apiConfig?.endpointMappings || {}).filter((m) => m?.path?.trim()).length,
													" / ",
													MAPPABLE_OPERATIONS.length
												]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-slate-500",
											children: [
												"Total API logs: ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono font-semibold",
													children: apiStats.totalCalls
												}),
												" · Errors: ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono font-semibold text-red-700",
													children: apiStats.errorCalls
												})
											]
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl bg-white border border-slate-200 p-5 space-y-2 text-xs",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
											className: "font-display text-sm font-semibold text-[#083D1F]",
											children: "Paystack Status"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-mono font-semibold text-slate-900",
											children: apiConfig?.paystackMode === "live_configured" ? "Configured (Live Checkout)" : "Sandbox Mode (Key Needed)"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-slate-600 leading-relaxed",
											children: apiConfig?.paystackMode === "live_configured" ? "Customer deposits initialize real Paystack Checkout sessions and verify both via webhook and server-side API check." : "Enter your Paystack Secret Key to enable real NGN wallet funding."
										})
									]
								})]
							})]
						}),
						tab === "finance" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-6",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-4",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
										className: "font-display text-base font-semibold text-[#083D1F]",
										children: "Financial Ledger & Refunds"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: handleExportCsv,
										className: "inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#083D1F] text-white text-xs font-semibold hover:bg-[#0D5C2F]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3.5 h-3.5" }), "Export CSV Report"]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
									onSubmit: handleRefund,
									className: "rounded-xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row gap-3 items-end",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex-1 w-full",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-xs font-medium text-slate-700 mb-1",
												children: "Verification Reference"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												required: true,
												placeholder: "NT-VER-...",
												value: refundForm.verificationReference,
												onChange: (e) => setRefundForm((p) => ({
													...p,
													verificationReference: e.target.value
												})),
												className: "w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex-1 w-full",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-xs font-medium text-slate-700 mb-1",
												children: "Refund Reason"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												required: true,
												placeholder: "e.g. Provider outage adjustment",
												value: refundForm.reason,
												onChange: (e) => setRefundForm((p) => ({
													...p,
													reason: e.target.value
												})),
												className: "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "submit",
											className: "px-5 py-2 rounded-lg bg-[#059669] text-white text-xs font-semibold whitespace-nowrap",
											children: "Issue Refund"
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-1 lg:grid-cols-2 gap-6",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-xl bg-white border border-slate-200 overflow-x-auto",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "px-5 py-3.5 border-b border-slate-200 font-display text-sm font-semibold",
											children: "Wallet Transactions"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("table", {
											className: "w-full text-left text-xs",
											children: /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
												className: "divide-y divide-slate-100",
												children: financeTx.map((tx) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
													className: "py-2.5 px-4",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "font-medium text-slate-900",
														children: tx.customerEmail
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
														className: "font-mono text-[11px] text-slate-500",
														children: [
															tx.reference,
															" · ",
															tx.category
														]
													})]
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("td", {
													className: `py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${tx.type === "debit" ? "text-slate-900" : "text-emerald-700"}`,
													children: [tx.type === "debit" ? "−" : "+", formatNaira(tx.amountKobo)]
												})] }, tx.reference))
											})
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-xl bg-white border border-slate-200 overflow-x-auto",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "px-5 py-3.5 border-b border-slate-200 font-display text-sm font-semibold",
											children: "Payment Deposits"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("table", {
											className: "w-full text-left text-xs",
											children: /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
												className: "divide-y divide-slate-100",
												children: financePayments.map((p) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
														className: "py-2.5 px-4",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
															className: "font-medium text-slate-900",
															children: p.customerEmail
														}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
															className: "font-mono text-[11px] text-slate-500",
															children: [
																p.reference,
																" · ",
																p.gateway
															]
														})]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-2.5 px-4",
														children: /* @__PURE__ */ import_jsx_runtime.jsx(StatusText, { status: p.status })
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("td", {
														className: "py-2.5 px-4 text-right font-mono font-semibold tabular-nums",
														children: formatNaira(p.amountKobo)
													})
												] }, p.reference))
											})
										})]
									})]
								})
							]
						}),
						tab === "logs" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-1 lg:grid-cols-2 gap-6",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl bg-white border border-slate-200 overflow-hidden",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "px-5 py-3.5 border-b border-slate-200 font-display text-sm font-semibold",
									children: "Audit Trail"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "divide-y divide-slate-100 max-h-[520px] overflow-y-auto text-xs",
									children: auditLogs.map((l) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "px-4 py-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono font-semibold text-slate-900",
												children: l.action
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-slate-400",
												children: formatDateTime(l.createdAt)
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-0.5 text-slate-500",
											children: [
												l.actorRole,
												" · ",
												l.resourceType,
												" ",
												l.resourceId
											]
										})]
									}, l.id))
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl bg-white border border-slate-200 overflow-hidden",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "px-5 py-3.5 border-b border-slate-200 font-display text-sm font-semibold",
									children: "Redacted API Request Logs"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "divide-y divide-slate-100 max-h-[520px] overflow-y-auto text-xs",
									children: apiLogs.map((l) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "px-4 py-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono font-semibold text-slate-900",
												children: [
													l.httpMethod,
													" ",
													l.endpointPath
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "font-mono text-slate-500",
												children: [
													l.httpStatus ?? "ERR",
													" · ",
													l.durationMs,
													"ms"
												]
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-0.5 font-mono text-[11px] text-slate-500 break-all",
											children: l.responseRedacted
										})]
									}, l.id))
								})]
							})]
						})
					]
				})]
			})
		]
	});
};
var ServicePriceEditor = ({ service, onSave }) => {
	const [baseCost, setBaseCost] = import_react.useState(String((service.baseCostKobo || 0) / 100));
	const [price, setPrice] = import_react.useState(String(service.priceKobo / 100));
	const [enabled, setEnabled] = import_react.useState(service.isEnabled);
	const margin = Number(baseCost) > 0 ? Math.round((Number(price) - Number(baseCost)) / Number(baseCost) * 100) : 0;
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "rounded-xl bg-white border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "max-w-md",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
					className: "text-xs text-slate-500",
					children: [
						service.category,
						" · ",
						/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "font-mono",
							children: service.code
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
					className: "font-display text-base font-semibold text-[#083D1F]",
					children: service.name
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "mt-1 text-xs text-slate-600",
					children: service.description
				})
			]
		}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "flex flex-wrap items-end gap-3",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
					className: "block text-[11px] text-slate-500 mb-1",
					children: "Provider Cost (₦)"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
					type: "number",
					min: 0,
					step: 10,
					value: baseCost,
					onChange: (e) => setBaseCost(e.target.value),
					className: "w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
				})] }),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
					className: "block text-[11px] text-slate-500 mb-1",
					children: "Customer Price (₦)"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
					type: "number",
					min: 0,
					step: 10,
					value: price,
					onChange: (e) => setPrice(e.target.value),
					className: "w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
				})] }),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "pb-1.5 text-xs font-mono text-slate-600 w-20",
					children: [margin, "% margin"]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
					className: "flex items-center gap-1.5 pb-1.5 text-xs text-slate-700",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
						type: "checkbox",
						checked: enabled,
						onChange: (e) => setEnabled(e.target.checked)
					}), "Enabled"]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => onSave(service, {
						baseCostNaira: Number(baseCost),
						priceNaira: Number(price),
						isEnabled: enabled
					}),
					className: "px-4 py-2 rounded-lg bg-[#083D1F] text-white text-xs font-semibold hover:bg-[#0D5C2F]",
					children: "Save"
				})
			]
		})]
	});
};
export { AdminConsole };
