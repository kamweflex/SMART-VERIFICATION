import { r as __toESM } from "./rolldown-runtime-nwr4M8im.js";
import { i as formatDateTime } from "./index-3xTrnPzv.js";
import { t as require_jsx_runtime } from "./react-vendor-BiK9FxCO.js";
import { l as require_react } from "./charts-vendor-m2t8yCsf.js";
import { F as Info, Q as Clock, at as CheckCheck, et as CircleX, nt as CircleAlert, st as Bell, tt as CircleCheck, u as TriangleAlert } from "./icons-vendor-CyiyARPW.js";
// src/components/StatusText.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var StatusText = ({ status, className = "" }) => {
	const s = (status || "").toLowerCase();
	if (s === "succeeded" || s === "completed" || s === "verified" || s === "active") return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
		className: `inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap ${className}`,
		children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: s === "succeeded" ? "Verified" : s.charAt(0).toUpperCase() + s.slice(1) })]
	});
	if (s === "needs_reconciliation" || s === "warning") return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
		className: `inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap ${className}`,
		children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Needs Status Check" })]
	});
	if (s === "pending" || s === "processing" || s === "initialized") return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
		className: `inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap ${className}`,
		children: [/* @__PURE__ */ import_jsx_runtime.jsx(Clock, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: s.charAt(0).toUpperCase() + s.slice(1) })]
	});
	if (s === "failed" || s === "suspended" || s === "reversed") return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
		className: `inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap ${className}`,
		children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: s.charAt(0).toUpperCase() + s.slice(1) })]
	});
	return /* @__PURE__ */ import_jsx_runtime.jsx("span", {
		className: `text-xs font-medium text-slate-600 ${className}`,
		children: status || "—"
	});
};
// src/components/NotificationBellMenu.tsx
var DEPOSIT_NOTIFICATION_PATTERN = /\b(wallet funded|deposit|wallet credited)\b/i;
var ADMIN_MESSAGE_PATTERN = /\b(message from admin|admin message|admin announcement|admin notice|admin update|by admin|wallet adjusted by admin|low provider balance)\b/i;
function isAllowedBellNotification(title, message) {
	const combined = `${title} ${message}`;
	return DEPOSIT_NOTIFICATION_PATTERN.test(combined) || ADMIN_MESSAGE_PATTERN.test(combined);
}
function normalizeKind(raw) {
	const lower = raw.toLowerCase();
	if (lower === "success") return "success";
	if (lower === "error" || lower === "failed") return "error";
	if (lower === "warning" || lower === "warn") return "warning";
	return "info";
}
var NotificationBellMenu = ({ serverNotifications, onMarkServerRead, onRefreshServer, footerLabel, onFooterClick }) => {
	const [open, setOpen] = import_react.useState(false);
	const [marking, setMarking] = import_react.useState(false);
	const rootRef = import_react.useRef(null);
	import_react.useEffect(() => {
		if (!open) return;
		const onPointerDown = (e) => {
			if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
		};
		const onKeyDown = (e) => {
			if (e.key === "Escape") setOpen(false);
		};
		document.addEventListener("mousedown", onPointerDown);
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("mousedown", onPointerDown);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [open]);
	const filtered = import_react.useMemo(() => {
		return serverNotifications.filter((n) => isAllowedBellNotification(n.title, n.message)).sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)).slice(0, 50);
	}, [serverNotifications]);
	const unreadCount = import_react.useMemo(() => filtered.filter((item) => !item.isRead).length, [filtered]);
	const handleToggle = () => {
		const next = !open;
		setOpen(next);
		if (next && onRefreshServer) onRefreshServer();
	};
	const handleMarkAllRead = async () => {
		setMarking(true);
		try {
			if (filtered.some((n) => !n.isRead)) await onMarkServerRead();
		} finally {
			setMarking(false);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		ref: rootRef,
		className: "relative",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
			type: "button",
			"data-no-spinner": "true",
			onClick: handleToggle,
			"aria-label": "Open notifications",
			"aria-expanded": open,
			className: "relative inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#083D1F] min-h-[40px]",
			children: [/* @__PURE__ */ import_jsx_runtime.jsx(Bell, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
				className: `inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${unreadCount > 0 ? "bg-[#0D5C2F] text-white" : "bg-slate-100 text-slate-500"}`,
				children: unreadCount
			})]
		}), open && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			role: "dialog",
			"aria-label": "Notifications",
			className: "fixed right-3 top-16 z-50 w-[min(23rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 sm:absolute sm:right-0 sm:top-full sm:mt-2",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "font-display text-sm font-bold text-[#083D1F]",
						children: "Notifications"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-[11px] text-slate-500",
						children: "Deposits & admin messages"
					})] }), unreadCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						"data-no-spinner": "true",
						disabled: marking,
						onClick: () => void handleMarkAllRead(),
						className: "inline-flex items-center gap-1 rounded-lg bg-[#EEF6F1] px-2.5 py-1.5 text-[11px] font-semibold text-[#0D5C2F] hover:bg-[#dceee3] disabled:opacity-60",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(CheckCheck, { className: "h-3.5 w-3.5" }), "Mark read"]
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "max-h-[24rem] divide-y divide-slate-100 overflow-y-auto",
					children: filtered.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "px-5 py-8 text-center",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(Bell, { className: "mx-auto h-7 w-7 text-slate-300" }),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-2 text-sm font-medium text-slate-600",
								children: "No notifications yet"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-0.5 text-xs text-slate-400",
								children: "Only deposit confirmations and messages from admin appear here."
							})
						]
					}) : filtered.map((item) => {
						const kind = normalizeKind(item.type);
						const isDeposit = DEPOSIT_NOTIFICATION_PATTERN.test(`${item.title} ${item.message}`);
						const icon = kind === "success" ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 text-emerald-600" }) : kind === "warning" ? /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "h-4 w-4 text-amber-600" }) : kind === "error" ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, { className: "h-4 w-4 text-red-600" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Info, { className: "h-4 w-4 text-sky-600" });
						return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: `flex items-start gap-3 px-4 py-3 text-left transition-colors ${item.isRead ? "bg-white" : "bg-[#EEF6F1]/55"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "mt-0.5 shrink-0",
								children: icon
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0 flex-1",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-start justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-xs font-bold text-[#083D1F] leading-snug",
											children: item.title
										}), !item.isRead && /* @__PURE__ */ import_jsx_runtime.jsx("span", { className: "mt-1 h-2 w-2 shrink-0 rounded-full bg-[#0D5C2F]" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-0.5 text-xs text-slate-600 leading-snug break-words",
										children: item.message
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-1 text-[10px] font-medium text-slate-400",
										children: [
											formatDateTime(item.createdAt),
											" · ",
											isDeposit ? "Deposit" : "Admin"
										]
									})
								]
							})]
						}, item.id);
					})
				}),
				footerLabel && onFooterClick && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					"data-no-spinner": "true",
					onClick: () => {
						setOpen(false);
						onFooterClick();
					},
					className: "w-full border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-center text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1]",
					children: footerLabel
				})
			]
		})]
	});
};
export { isAllowedBellNotification as n, StatusText as r, NotificationBellMenu as t };
