const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/pdf-vendor-BW9cHmUu.js","assets/rolldown-runtime-nwr4M8im.js"])))=>i.map(i=>d[i]);
import { r as __toESM } from "./rolldown-runtime-nwr4M8im.js";
import { l as require_react } from "./charts-vendor-m2t8yCsf.js";
import { $ as Clock3, A as LogOut, B as FileText, C as Printer, D as MessageCircle, G as EyeOff, K as ExternalLink, L as IdCard, M as LoaderCircle, N as LayoutDashboard, O as Menu, P as KeyRound, Q as Clock, R as History, S as RefreshCw, U as FileBadge2, W as Eye, X as Copy, Y as CreditCard, Z as CodeXml, _ as ShieldCheck, d as Trash2, h as Smartphone, i as Wallet, it as Check, lt as ArrowRight, n as X, nt as CircleAlert, o as User, q as Download, tt as CircleCheck, u as TriangleAlert, ut as ArrowLeft, w as Plus, y as SearchCheck } from "./icons-vendor-CyiyARPW.js";
import { a as formatNaira, f as __vitePreload, i as formatDateTime, l as showToast, n as apiRequest, o as generateIdempotencyKey, r as downloadAuthenticatedFile, s as getAuthToken, t as BrandMark, u as PWAInstallButton } from "./index-3xTrnPzv.js";
import { t as require_jsx_runtime } from "./react-vendor-BiK9FxCO.js";
import { n as isAllowedBellNotification, r as StatusText, t as NotificationBellMenu } from "./NotificationBellMenu-Bz5-Ztuf.js";
// src/components/ConsentNoticeModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ConsentNoticeModal = ({ onClose }) => /* @__PURE__ */ import_jsx_runtime.jsx("div", {
	className: "fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto",
	children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "bg-[#0D5C2F] px-6 py-4 text-white flex items-center justify-between gap-4",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex items-center gap-2.5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "w-5 h-5 text-emerald-200 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
					className: "font-display text-base font-bold",
					children: "Data Owner Authorization Notice"
				})]
			}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
				type: "button",
				onClick: onClose,
				"aria-label": "Close notice",
				className: "p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-white/10",
				children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-4 h-4" })
			})]
		}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "p-6 space-y-4 text-sm text-slate-700 leading-relaxed",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx("p", { children: "By submitting a verification, validation, clearance, or modification request on SmartVarfy, you confirm that you have obtained clear authorization from the owner of the identity details being submitted." }),
				/* @__PURE__ */ import_jsx_runtime.jsx("p", { children: "You agree to use any returned identity information strictly for the authorized purpose requested by the data owner and to handle downloaded slips responsibly." }),
				/* @__PURE__ */ import_jsx_runtime.jsx("p", { children: "For privacy protection, raw 11-digit NIN and BVN numbers are immediately masked in your account history and excluded from application logs. Encrypted slip summaries remain available until their retention window expires." }),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "pt-2 flex justify-end",
					children: /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onClose,
						className: "px-5 py-2.5 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] text-xs font-semibold text-white",
						children: "I Understand"
					})
				})
			]
		})]
	})
});
// src/components/DeveloperApiPanel.tsx
var DeveloperApiPanel = () => {
	const [keys, setKeys] = import_react.useState([]);
	const [label, setLabel] = import_react.useState("");
	const [creating, setCreating] = import_react.useState(false);
	const [newSecret, setNewSecret] = import_react.useState(null);
	const [error, setError] = import_react.useState(null);
	const [copied, setCopied] = import_react.useState(null);
	const [lang, setLang] = import_react.useState("curl");
	const origin = typeof window !== "undefined" ? window.location.origin : "https://your-domain.com";
	const loadKeys = import_react.useCallback(async () => {
		try {
			const data = await apiRequest("/api/customer/api-keys");
			setKeys(data.apiKeys);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to load API keys.");
		}
	}, []);
	import_react.useEffect(() => {
		loadKeys();
	}, [loadKeys]);
	const handleCreate = async (e) => {
		e.preventDefault();
		setError(null);
		setCreating(true);
		try {
			const res = await apiRequest("/api/customer/api-keys", {
				method: "POST",
				body: JSON.stringify({ name: label })
			});
			setNewSecret(res.secretKey);
			setLabel("");
			await loadKeys();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to create API key.");
		} finally {
			setCreating(false);
		}
	};
	const handleRevoke = async (id) => {
		try {
			await apiRequest(`/api/customer/api-keys/${id}`, { method: "DELETE" });
			await loadKeys();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to revoke API key.");
		}
	};
	const copyText = (text, id) => {
		navigator.clipboard?.writeText(text).catch(() => {});
		setCopied(id);
		setTimeout(() => setCopied(null), 1800);
	};
	const snippets = {
		curl: `curl -X POST "${origin}/api/v1/verify" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "serviceCode": "nin_verify",
    "fields": { "nin": "12345678901" },
    "consentAccepted": true,
    "consentPurpose": "Customer KYC Onboarding",
    "idempotencyKey": "req-unique-0001"
  }'`,
		node: `const response = await fetch("${origin}/api/v1/verify", {
  method: "POST",
  headers: {
    "Authorization": "Bearer YOUR_API_KEY",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    serviceCode: "bvn_verify",
    fields: { bvn: "22123456789" },
    consentAccepted: true,
    consentPurpose: "Customer KYC Onboarding",
    idempotencyKey: crypto.randomUUID()
  })
});
const result = await response.json();`,
		php: `$ch = curl_init("${origin}/api/v1/verify");
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
  "Authorization: Bearer YOUR_API_KEY",
  "Content-Type: application/json"
]);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
  "serviceCode" => "cac_verify",
  "fields" => ["rcNumber" => "RC1234567"],
  "consentAccepted" => true,
  "consentPurpose" => "Vendor Due Diligence",
  "idempotencyKey" => uniqid("req_", true)
]));
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
$result = json_decode(curl_exec($ch), true);`
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-2xl bg-[#0D5C2F] text-white p-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs font-medium text-emerald-200",
						children: "Developer REST API · /api/v1"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "mt-1 font-display text-2xl font-bold",
						children: "Integrate NIN, BVN, CAC & Modifications"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-2 text-sm text-emerald-50/90 max-w-2xl",
						children: "Connect your apps, mobile builds, or partner platforms directly to your SmartVarfy wallet. Every request routes through our centralized backend adapter with your upstream provider key kept strictly hidden on the server."
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "mt-3 font-mono text-xs text-emerald-200",
						children: ["Base URL: ", /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "text-white",
							children: [origin, "/api/v1"]
						})]
					})
				]
			}),
			error && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800",
				children: error
			}),
			newSecret && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-xl bg-amber-50 border border-amber-300 p-5 space-y-2",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs font-semibold text-amber-900",
						children: "Copy your new API key now — it will not be shown again."
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("code", {
							className: "flex-1 rounded-lg bg-white border border-amber-200 px-3 py-2 font-mono text-xs break-all text-slate-900",
							children: newSecret
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => copyText(newSecret, "new-key"),
							className: "px-3 py-2 rounded-lg bg-[#0B172A] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap",
							children: [copied === "new-key" ? /* @__PURE__ */ import_jsx_runtime.jsx(Check, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "w-3.5 h-3.5" }), copied === "new-key" ? "Copied" : "Copy"]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: () => setNewSecret(null),
						className: "text-xs text-amber-800 hover:underline",
						children: "I have saved this key securely"
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-xl bg-white border border-slate-200 p-6 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "w-4 h-4 text-emerald-700" }), /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-semibold text-[#0B172A]",
							children: "Your API Keys"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: handleCreate,
						className: "flex flex-col sm:flex-row gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							required: true,
							placeholder: "Key label (e.g. Production Backend)",
							value: label,
							onChange: (e) => setLabel(e.target.value),
							className: "flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#059669] focus:outline-none"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "submit",
							disabled: creating,
							className: "inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-xs font-semibold text-white whitespace-nowrap",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "w-3.5 h-3.5" }), creating ? "Generating…" : "Generate API Key"]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "overflow-x-auto border border-slate-200 rounded-lg",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
							className: "w-full text-left border-collapse text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
								className: "bg-slate-50 border-b border-slate-200 text-slate-500",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2.5 px-4",
										children: "Label"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2.5 px-4",
										children: "Prefix"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2.5 px-4",
										children: "Status"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2.5 px-4",
										children: "Last Used"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2.5 px-4 text-right",
										children: "Action"
									})
								]
							}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
								className: "divide-y divide-slate-100",
								children: keys.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("tr", { children: /* @__PURE__ */ import_jsx_runtime.jsx("td", {
									colSpan: 5,
									className: "py-6 text-center text-slate-500",
									children: "No API keys created yet."
								}) }) : keys.map((k) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-3 px-4 font-medium text-slate-900",
										children: k.name
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
										className: "py-3 px-4 font-mono text-slate-600",
										children: [k.keyPrefix, "••••"]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-3 px-4",
										children: k.isActive ? /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-emerald-700 font-medium",
											children: "Active"
										}) : /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-slate-400",
											children: "Revoked"
										})
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-3 px-4 text-slate-500",
										children: formatDateTime(k.lastUsedAt)
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-3 px-4 text-right",
										children: k.isActive && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => handleRevoke(k.id),
											className: "inline-flex items-center gap-1 text-red-700 hover:underline font-medium",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "w-3 h-3" }), " Revoke"]
										})
									})
								] }, k.id))
							})]
						})
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-xl bg-white border border-slate-200 overflow-hidden",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "px-6 py-4 border-b border-slate-200",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-base font-semibold text-[#0B172A]",
						children: "REST Endpoints"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "mt-0.5 text-xs text-slate-500",
						children: [
							"Authenticate using ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono",
								children: "Authorization: Bearer YOUR_API_KEY"
							}),
							" or ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono",
								children: "X-API-KEY"
							}),
							"."
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "divide-y divide-slate-100 text-xs",
					children: [
						{
							method: "GET",
							path: "/api/v1/services",
							desc: "List enabled verification services, required input fields, and current NGN prices."
						},
						{
							method: "GET",
							path: "/api/v1/wallet/balance",
							desc: "Check your live NGN wallet balance before initiating paid requests."
						},
						{
							method: "POST",
							path: "/api/v1/verify",
							desc: "Execute an authorized NIN, BVN, CAC, Validation, Personalisation, or IPE request with idempotency protection."
						},
						{
							method: "GET",
							path: "/api/v1/verifications/:reference",
							desc: "Retrieve the masked status, slip download URL, and authorized result summary."
						},
						{
							method: "GET",
							path: "/api/v1/verifications/:reference/slip",
							desc: "Download the real printable PDF slip (Regular, Standard, Premium, VNIN, or receipt)."
						}
					].map((ep) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "font-mono",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: `font-semibold mr-2 ${ep.method === "POST" ? "text-[#0D5C2F]" : "text-[#083D1F]"}`,
								children: ep.method
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-slate-900",
								children: ep.path
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-slate-600",
							children: ep.desc
						})]
					}, ep.path))
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-xl bg-[#083D1F] text-white overflow-hidden",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "px-5 py-3 border-b border-white/10 flex items-center justify-between gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex items-center gap-1 p-1 bg-white/10 rounded-lg",
						children: [
							"curl",
							"node",
							"php"
						].map((l) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setLang(l),
							className: `px-3 py-1 rounded text-xs font-medium ${lang === l ? "bg-white text-[#083D1F]" : "text-emerald-100 hover:text-white"}`,
							children: l === "curl" ? "cURL" : l === "node" ? "Node.js" : "PHP"
						}, l))
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => copyText(snippets[lang], "snippet"),
						className: "inline-flex items-center gap-1.5 text-xs text-emerald-100 hover:text-white",
						children: [copied === "snippet" ? /* @__PURE__ */ import_jsx_runtime.jsx(Check, { className: "w-3.5 h-3.5 text-emerald-300" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "w-3.5 h-3.5" }), copied === "snippet" ? "Copied" : "Copy snippet"]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
					className: "p-5 overflow-x-auto font-mono text-xs leading-relaxed text-emerald-100",
					children: snippets[lang]
				})]
			})
		]
	});
};
// src/components/CustomerVtuPanel.tsx
var NETWORK_LOGOS = {
	MTN: "/assets/vtu/mtn.png",
	AIRTEL: "/assets/vtu/airtel.png",
	GLO: "/assets/vtu/glo.png",
	"9MOBILE": "/assets/vtu/9mobile.png"
};
var CABLE_LOGOS = {
	DSTV: "/assets/vtu/dstv.png",
	GOTV: "/assets/vtu/gotv.png",
	STARTIME: "/assets/vtu/startimes.png"
};
var EXAM_LOGOS = {
	WAEC: "/assets/vtu/waec.png",
	NECO: "/assets/vtu/neco.png",
	NABTEB: "/assets/vtu/nabteb.png"
};
var CustomerVtuPanel = ({ walletBalanceKobo, initialTab = "data", onGoToWallet, onGoToAccount, onBalanceChanged }) => {
	const [subTab, setSubTab] = import_react.useState(initialTab);
	import_react.useEffect(() => {
		setSubTab(initialTab);
	}, [initialTab]);
	const [catalog, setCatalog] = import_react.useState(null);
	const [orders, setOrders] = import_react.useState([]);
	const [loading, setLoading] = import_react.useState(false);
	const [ordersLoading, setOrdersLoading] = import_react.useState(false);
	const [submitting, setSubmitting] = import_react.useState(false);
	const [catalogError, setCatalogError] = import_react.useState("");
	const [feedback, setFeedbackState] = import_react.useState(null);
	const setFeedback = import_react.useCallback((next) => {
		setFeedbackState(next);
		if (next) showToast({
			kind: next.kind,
			text: next.text,
			skipInline: true,
			bellCategory: "purchase",
			saveToBell: false,
			title: next.kind === "success" ? "Purchase Successful" : next.kind === "warning" ? "Order Processing" : "Purchase Update"
		});
	}, []);
	const [transactionPin, setTransactionPin] = import_react.useState("");
	const [dataNetwork, setDataNetwork] = import_react.useState("MTN");
	const [dataTypeFilter, setDataTypeFilter] = import_react.useState("ALL");
	const [dataPlanId, setDataPlanId] = import_react.useState("");
	const [dataPhone, setDataPhone] = import_react.useState("");
	const [airtimeNetwork, setAirtimeNetwork] = import_react.useState("MTN");
	const [airtimePhone, setAirtimePhone] = import_react.useState("");
	const [airtimeAmount, setAirtimeAmount] = import_react.useState("500");
	const [cableProvider, setCableProvider] = import_react.useState("GOTV");
	const [cablePlanId, setCablePlanId] = import_react.useState("");
	const [smartCardNumber, setSmartCardNumber] = import_react.useState("");
	const [cableCustomerName, setCableCustomerName] = import_react.useState(null);
	const [cableValidating, setCableValidating] = import_react.useState(false);
	const [discoId, setDiscoId] = import_react.useState("1");
	const [meterType, setMeterType] = import_react.useState("PREPAID");
	const [meterNumber, setMeterNumber] = import_react.useState("");
	const [electricityAmount, setElectricityAmount] = import_react.useState("1000");
	const [meterInfo, setMeterInfo] = import_react.useState(null);
	const [meterValidating, setMeterValidating] = import_react.useState(false);
	const [examName, setExamName] = import_react.useState("WAEC");
	const [examQty, setExamQty] = import_react.useState(1);
	const loadCatalog = import_react.useCallback(async (forceRefresh = false) => {
		setLoading(true);
		setCatalogError("");
		try {
			const res = await apiRequest(`/api/customer/vtu/catalog${forceRefresh ? "?refresh=1" : ""}`);
			if (!res.ok) throw new Error("Could not load live VTU catalogue.");
			setCatalog(res);
		} catch (err) {
			setCatalogError(err instanceof Error ? err.message : "Unable to load VTU catalogue right now.");
		} finally {
			setLoading(false);
		}
	}, []);
	const loadOrders = import_react.useCallback(async () => {
		setOrdersLoading(true);
		try {
			const res = await apiRequest("/api/customer/vtu/history");
			if (res.ok) setOrders(res.orders || []);
		} catch {} finally {
			setOrdersLoading(false);
		}
	}, []);
	import_react.useEffect(() => {
		loadCatalog(false);
		loadOrders();
	}, [loadCatalog, loadOrders]);
	const networkDataPlans = import_react.useMemo(() => catalog?.dataPlans?.[dataNetwork] || [], [catalog, dataNetwork]);
	const planTypes = import_react.useMemo(() => {
		const set = /* @__PURE__ */ new Set();
		for (const p of networkDataPlans) if (p.plan_type) set.add(p.plan_type);
		return ["ALL", ...Array.from(set)];
	}, [networkDataPlans]);
	const filteredDataPlans = import_react.useMemo(() => dataTypeFilter === "ALL" ? networkDataPlans : networkDataPlans.filter((p) => p.plan_type === dataTypeFilter), [networkDataPlans, dataTypeFilter]);
	import_react.useEffect(() => {
		if (!filteredDataPlans.some((p) => String(p.id) === dataPlanId)) setDataPlanId(filteredDataPlans[0] ? String(filteredDataPlans[0].id) : "");
	}, [filteredDataPlans, dataPlanId]);
	const selectedDataPlan = filteredDataPlans.find((p) => String(p.id) === dataPlanId) || null;
	const cableBucket = import_react.useMemo(() => {
		if (!catalog) return [];
		if (cableProvider === "GOTV") return catalog.cablePlans.GOTV;
		if (cableProvider === "DSTV") return catalog.cablePlans.DSTV;
		return catalog.cablePlans.STARTIMES;
	}, [catalog, cableProvider]);
	import_react.useEffect(() => {
		if (!cableBucket.some((p) => String(p.id) === cablePlanId)) setCablePlanId(cableBucket[0] ? String(cableBucket[0].id) : "");
	}, [cableBucket, cablePlanId]);
	const selectedCablePlan = cableBucket.find((p) => String(p.id) === cablePlanId) || null;
	const selectedExamPrice = catalog?.examPrices?.[examName] || null;
	const handleValidateIuc = async () => {
		if (!/^\d{6,20}$/.test(smartCardNumber.trim())) {
			setFeedback({
				kind: "error",
				text: "Enter a valid smart card / IUC number first."
			});
			return;
		}
		setCableValidating(true);
		setCableCustomerName(null);
		setFeedback(null);
		try {
			const res = await apiRequest(`/api/customer/vtu/validate-iuc?cablename=${encodeURIComponent(cableProvider)}&smartCardNumber=${encodeURIComponent(smartCardNumber.trim())}`);
			if (res.valid && res.customerName) setCableCustomerName(res.customerName);
			else setFeedback({
				kind: "error",
				text: res.error || "Smart card number could not be verified."
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Smart card validation failed."
			});
		} finally {
			setCableValidating(false);
		}
	};
	const handleValidateMeter = async () => {
		if (!/^\d{6,20}$/.test(meterNumber.trim())) {
			setFeedback({
				kind: "error",
				text: "Enter a valid meter number first."
			});
			return;
		}
		setMeterValidating(true);
		setMeterInfo(null);
		setFeedback(null);
		try {
			const res = await apiRequest(`/api/customer/vtu/validate-meter?discoId=${encodeURIComponent(discoId)}&meterNumber=${encodeURIComponent(meterNumber.trim())}&meterType=${encodeURIComponent(meterType)}`);
			if (res.valid && res.customerName) setMeterInfo({
				name: res.customerName,
				address: res.address
			});
			else setFeedback({
				kind: "error",
				text: res.error || "Meter number could not be verified."
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Meter validation failed."
			});
		} finally {
			setMeterValidating(false);
		}
	};
	const submitPurchase = async (payload) => {
		setFeedback(null);
		if (!catalog?.hasPin) {
			setFeedback({
				kind: "error",
				text: "Please set your 4-digit Transaction PIN in Account & PIN before making purchases."
			});
			return;
		}
		if (!/^\d{4}$/.test(transactionPin.trim())) {
			setFeedback({
				kind: "error",
				text: "Enter your 4-digit Transaction PIN to confirm this order."
			});
			return;
		}
		setSubmitting(true);
		try {
			const res = await apiRequest("/api/customer/vtu/purchase", {
				method: "POST",
				body: JSON.stringify({
					...payload,
					transactionPin: transactionPin.trim(),
					idempotencyKey: generateIdempotencyKey()
				})
			});
			setTransactionPin("");
			await Promise.all([onBalanceChanged(), loadOrders()]);
			if (res.status === "pending") setFeedback({
				kind: "warning",
				text: res.message || "Order submitted and is processing with the provider.",
				reference: res.reference
			});
			else setFeedback({
				kind: "success",
				text: res.message || "Order completed successfully.",
				reference: res.reference,
				token: res.token,
				pins: res.pins
			});
		} catch (err) {
			await Promise.all([onBalanceChanged(), loadOrders()]);
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Order could not be completed."
			});
		} finally {
			setSubmitting(false);
		}
	};
	const airtimePercent = catalog?.pricingRules?.airtimePercent ?? 0;
	const electricityFeeKobo = catalog?.pricingRules?.electricityFeeKobo ?? 0;
	const activeAmountKobo = subTab === "data" ? selectedDataPlan?.priceKobo || 0 : subTab === "airtime" ? (Number(airtimeAmount) || 0) > 0 ? Math.max(100, Math.round((Number(airtimeAmount) || 0) * 100 * (1 + airtimePercent / 100))) : 0 : subTab === "cable" ? selectedCablePlan?.priceKobo || 0 : subTab === "electricity" ? (Number(electricityAmount) || 0) > 0 ? (Number(electricityAmount) || 0) * 100 + electricityFeeKobo : 0 : subTab === "exam" ? (selectedExamPrice?.priceKobo || 0) * examQty : 0;
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs font-semibold uppercase tracking-[0.16em] text-[#0D5C2F]",
						children: "Virtual Purchases"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "mt-1 font-display text-2xl font-bold text-[#083D1F] sm:text-3xl",
						children: "Data, airtime & bill payments"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-1 text-sm text-slate-600",
						children: "Instant top-ups funded directly from your SmartVarfy wallet."
					})
				] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: onGoToWallet,
						className: "inline-flex items-center gap-2 rounded-xl bg-[#0D5C2F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#083D1F]",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(Wallet, { className: "h-4 w-4" }),
							" Balance: ",
							formatNaira(walletBalanceKobo)
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => {
							loadCatalog(true);
							loadOrders();
						},
						disabled: loading,
						className: "inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `h-3.5 w-3.5 ${loading ? "animate-spin" : ""}` }), " Refresh"]
					})]
				})]
			}),
			catalog && !catalog.hasPin && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start gap-2.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "mt-0.5 h-5 w-5 shrink-0 text-amber-700" }), /* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
						"Set your 4-digit Transaction PIN in ",
						/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Account & PIN" }),
						" before buying airtime, data, or bills."
					] })]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: onGoToAccount,
					className: "rounded-lg bg-amber-900 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-800",
					children: "Set PIN"
				})]
			}),
			catalogError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				role: "alert",
				className: "flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, { className: "mt-0.5 h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: catalogError })]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "flex flex-wrap gap-2 border-b border-slate-200 pb-2",
				children: [
					{
						id: "data",
						label: "Data Bundles",
						imageSrc: "/assets/services/data.png"
					},
					{
						id: "airtime",
						label: "Airtime",
						imageSrc: "/assets/services/airtime.png"
					},
					{
						id: "cable",
						label: "Cable TV",
						imageSrc: "/assets/services/cable.png"
					},
					{
						id: "electricity",
						label: "Electricity",
						imageSrc: "/assets/services/electricity.png"
					},
					{
						id: "exam",
						label: "Exam PINs",
						imageSrc: "/assets/services/exam.png"
					},
					{
						id: "history",
						label: `My Orders (${orders.length})`,
						imageSrc: "/assets/services/vtu-orders.png"
					}
				].map((item) => {
					const active = subTab === item.id;
					return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => {
							setSubTab(item.id);
							setFeedback(null);
						},
						className: `inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${active ? "bg-[#083D1F] text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`,
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white p-0.5 overflow-hidden",
							children: /* @__PURE__ */ import_jsx_runtime.jsx("img", {
								src: item.imageSrc,
								alt: "",
								className: "h-full w-full object-contain"
							})
						}), item.label]
					}, item.id);
				})
			}),
			subTab !== "history" ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 gap-5 lg:grid-cols-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2",
					children: [
						subTab === "data" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "text-xs font-semibold text-slate-700",
									children: "Network"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "mt-2 grid grid-cols-4 gap-2.5",
									children: [
										"MTN",
										"GLO",
										"AIRTEL",
										"9MOBILE"
									].map((net) => {
										const active = dataNetwork === net;
										return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => {
												setDataNetwork(net);
												setDataTypeFilter("ALL");
											},
											className: `flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-all ${active ? "border-[#0D5C2F] bg-[#EEF6F1] ring-2 ring-[#0D5C2F]/25" : "border-slate-200 bg-white hover:bg-slate-50"}`,
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("img", {
												src: NETWORK_LOGOS[net],
												alt: net,
												className: "h-11 w-11 rounded-lg object-cover"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `text-[11px] font-bold ${active ? "text-[#083D1F]" : "text-slate-600"}`,
												children: net === "9MOBILE" ? "9mobile" : net
											})]
										}, net);
									})
								})] }),
								planTypes.length > 2 && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex flex-wrap gap-1.5",
									children: planTypes.map((pt) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setDataTypeFilter(pt),
										className: `rounded-lg px-2.5 py-1 text-[11px] font-semibold ${dataTypeFilter === pt ? "bg-[#083D1F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`,
										children: pt
									}, pt))
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-semibold text-slate-700",
									children: "Data plan"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
									value: dataPlanId,
									onChange: (e) => setDataPlanId(e.target.value),
									className: "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm",
									children: filteredDataPlans.map((p) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
										value: String(p.id),
										children: [
											p.plan,
											" · ",
											p.plan_type,
											" (",
											p.month_validate,
											") — ₦",
											p.priceNaira.toLocaleString("en-NG")
										]
									}, p.id))
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-semibold text-slate-700",
									children: "Recipient phone number"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "tel",
									inputMode: "numeric",
									maxLength: 11,
									placeholder: "08012345678",
									value: dataPhone,
									onChange: (e) => setDataPhone(e.target.value.replace(/\D/g, "")),
									className: "mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
								})] })
							]
						}),
						subTab === "airtime" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "text-xs font-semibold text-slate-700",
									children: "Network"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "mt-2 grid grid-cols-4 gap-2.5",
									children: [
										"MTN",
										"GLO",
										"AIRTEL",
										"9MOBILE"
									].map((net) => {
										const active = airtimeNetwork === net;
										return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => setAirtimeNetwork(net),
											className: `flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-all ${active ? "border-[#0D5C2F] bg-[#EEF6F1] ring-2 ring-[#0D5C2F]/25" : "border-slate-200 bg-white hover:bg-slate-50"}`,
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("img", {
												src: NETWORK_LOGOS[net],
												alt: net,
												className: "h-11 w-11 rounded-lg object-cover"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `text-[11px] font-bold ${active ? "text-[#083D1F]" : "text-slate-600"}`,
												children: net === "9MOBILE" ? "9mobile" : net
											})]
										}, net);
									})
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-semibold text-slate-700",
									children: "Recipient phone number"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "tel",
									inputMode: "numeric",
									maxLength: 11,
									placeholder: "08012345678",
									value: airtimePhone,
									onChange: (e) => setAirtimePhone(e.target.value.replace(/\D/g, "")),
									className: "mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-xs font-semibold text-slate-700",
										children: "Amount (₦)"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: 50,
										max: 5e4,
										value: airtimeAmount,
										onChange: (e) => setAirtimeAmount(e.target.value),
										className: "mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "mt-2 flex flex-wrap gap-2",
										children: [
											"100",
											"200",
											"500",
											"1000",
											"2000",
											"5000"
										].map((preset) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => setAirtimeAmount(preset),
											className: "rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50",
											children: ["₦", Number(preset).toLocaleString("en-NG")]
										}, preset))
									})
								] })
							]
						}),
						subTab === "cable" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "text-xs font-semibold text-slate-700",
									children: "Cable provider"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "mt-2 grid grid-cols-3 gap-3",
									children: [
										{
											code: "DSTV",
											label: "DStv"
										},
										{
											code: "GOTV",
											label: "GOtv"
										},
										{
											code: "STARTIME",
											label: "StarTimes"
										}
									].map((item) => {
										const active = cableProvider === item.code;
										return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => {
												setCableProvider(item.code);
												setCableCustomerName(null);
											},
											className: `flex flex-col items-center gap-1.5 rounded-xl border p-3 transition-all ${active ? "border-[#0D5C2F] bg-[#EEF6F1] ring-2 ring-[#0D5C2F]/25" : "border-slate-200 bg-white hover:bg-slate-50"}`,
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("img", {
												src: CABLE_LOGOS[item.code],
												alt: item.label,
												className: "h-12 w-12 rounded-lg object-cover"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: `text-xs font-bold ${active ? "text-[#083D1F]" : "text-slate-600"}`,
												children: item.label
											})]
										}, item.code);
									})
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-semibold text-slate-700",
									children: "Package"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
									value: cablePlanId,
									onChange: (e) => setCablePlanId(e.target.value),
									className: "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm",
									children: [cableBucket.map((p) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
										value: String(p.id),
										children: [
											p.package,
											" — ₦",
											p.priceNaira.toLocaleString("en-NG")
										]
									}, p.id)), cableBucket.length === 0 && /* @__PURE__ */ import_jsx_runtime.jsx("option", {
										value: "",
										children: "No packages currently available"
									})]
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-xs font-semibold text-slate-700",
										children: "Smart card / IUC number"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "mt-1.5 flex gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											inputMode: "numeric",
											placeholder: "Enter smart card number",
											value: smartCardNumber,
											onChange: (e) => {
												setSmartCardNumber(e.target.value.replace(/\D/g, ""));
												setCableCustomerName(null);
											},
											className: "min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => void handleValidateIuc(),
											disabled: cableValidating,
											className: "rounded-xl border border-[#0D5C2F] px-4 text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1] disabled:opacity-60",
											children: cableValidating ? "Checking…" : "Verify"
										})]
									}),
									cableCustomerName && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-2 text-xs font-semibold text-emerald-700",
										children: ["Verified: ", cableCustomerName]
									})
								] })
							]
						}),
						subTab === "electricity" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-1 gap-3 sm:grid-cols-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-xs font-semibold text-slate-700",
										children: "Distribution company"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
										value: discoId,
										onChange: (e) => {
											setDiscoId(e.target.value);
											setMeterInfo(null);
										},
										className: "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm",
										children: (catalog?.discos || []).map((d) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: String(d.id),
											children: d.name
										}, d.id))
									})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-xs font-semibold text-slate-700",
										children: "Meter type"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
										value: meterType,
										onChange: (e) => {
											setMeterType(e.target.value);
											setMeterInfo(null);
										},
										className: "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "PREPAID",
											children: "Prepaid"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: "POSTPAID",
											children: "Postpaid"
										})]
									})] })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-xs font-semibold text-slate-700",
										children: "Meter number"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "mt-1.5 flex gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											inputMode: "numeric",
											placeholder: "Enter meter number",
											value: meterNumber,
											onChange: (e) => {
												setMeterNumber(e.target.value.replace(/\D/g, ""));
												setMeterInfo(null);
											},
											className: "min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => void handleValidateMeter(),
											disabled: meterValidating,
											className: "rounded-xl border border-[#0D5C2F] px-4 text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1] disabled:opacity-60",
											children: meterValidating ? "Checking…" : "Verify"
										})]
									}),
									meterInfo && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-2 text-xs font-semibold text-emerald-700",
										children: [
											"Verified: ",
											meterInfo.name,
											meterInfo.address ? ` · ${meterInfo.address}` : ""
										]
									})
								] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									className: "block text-xs font-semibold text-slate-700",
									children: "Amount (₦)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: 500,
									max: 1e5,
									value: electricityAmount,
									onChange: (e) => setElectricityAmount(e.target.value),
									className: "mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
								})] })
							]
						}),
						subTab === "exam" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "text-xs font-semibold text-slate-700",
								children: "Exam body"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "mt-2 grid grid-cols-3 gap-3",
								children: [
									"WAEC",
									"NECO",
									"NABTEB"
								].map((name) => {
									const info = catalog?.examPrices?.[name];
									return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setExamName(name),
										className: `flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-all ${examName === name ? "border-[#0D5C2F] bg-[#EEF6F1] ring-2 ring-[#0D5C2F]/25" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`,
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("img", {
												src: EXAM_LOGOS[name],
												alt: name,
												className: "h-12 w-12 rounded-lg bg-white object-contain p-0.5"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-xs font-bold text-[#083D1F]",
												children: name
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "font-mono text-[11px] text-slate-600",
												children: info ? `₦${info.amount.toLocaleString("en-NG")}` : "—"
											})
										]
									}, name);
								})
							})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-semibold text-slate-700",
								children: "Quantity (1–5)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
								value: examQty,
								onChange: (e) => setExamQty(Number(e.target.value)),
								className: "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm",
								children: [
									1,
									2,
									3,
									4,
									5
								].map((q) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
									value: q,
									children: [
										q,
										" PIN",
										q > 1 ? "s" : ""
									]
								}, q))
							})] })]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl bg-[#EEF6F1] p-4",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-slate-600",
										children: "Total charge (server-verified)"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-1 font-mono text-2xl font-bold text-[#083D1F] tabular-nums",
										children: formatNaira(activeAmountKobo)
									}),
									subTab === "airtime" && airtimePercent !== 0 && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-1 text-[11px] font-medium text-[#0D5C2F]",
										children: airtimePercent < 0 ? `Includes ${Math.abs(airtimePercent)}% airtime discount` : `Includes ${airtimePercent}% service fee`
									}),
									subTab === "electricity" && electricityFeeKobo > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-1 text-[11px] font-medium text-[#0D5C2F]",
										children: [
											"Includes ",
											formatNaira(electricityFeeKobo),
											" service fee"
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-1 text-xs text-slate-500",
										children: ["Wallet balance: ", formatNaira(walletBalanceKobo)]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-semibold text-slate-700",
								children: "4-digit Transaction PIN"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "password",
								inputMode: "numeric",
								maxLength: 4,
								placeholder: "••••",
								value: transactionPin,
								onChange: (e) => setTransactionPin(e.target.value.replace(/\D/g, "")),
								className: "mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-center font-mono text-lg tracking-[0.4em]"
							})] })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							"data-inline-notice": "custom",
							disabled: submitting || activeAmountKobo <= 0 || !catalog,
							onClick: () => {
								if (subTab === "data") submitPurchase({
									serviceType: "data",
									network: dataNetwork,
									phone: dataPhone.trim(),
									planId: Number(dataPlanId)
								});
								else if (subTab === "airtime") submitPurchase({
									serviceType: "airtime",
									network: airtimeNetwork,
									phone: airtimePhone.trim(),
									amountNaira: Number(airtimeAmount)
								});
								else if (subTab === "cable") submitPurchase({
									serviceType: "cable",
									cablename: cableProvider,
									planId: Number(cablePlanId),
									smartCardNumber: smartCardNumber.trim()
								});
								else if (subTab === "electricity") submitPurchase({
									serviceType: "electricity",
									discoId: Number(discoId),
									meterNumber: meterNumber.trim(),
									meterType,
									amountNaira: Number(electricityAmount)
								});
								else if (subTab === "exam") submitPurchase({
									serviceType: "exam",
									examName,
									quantity: examQty
								});
							},
							className: "mt-5 w-full rounded-xl bg-[#0D5C2F] px-4 py-3.5 text-sm font-bold text-white hover:bg-[#083D1F] disabled:opacity-50",
							children: submitting ? "Processing order…" : `Pay ${formatNaira(activeAmountKobo)}`
						}),
						feedback && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							role: feedback.kind === "error" ? "alert" : "status",
							"aria-live": "polite",
							className: `mt-3 rounded-xl border p-3.5 text-xs ${feedback.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-950" : feedback.kind === "warning" ? "border-amber-200 bg-amber-50 text-amber-950" : "border-red-200 bg-red-50 text-red-950"}`,
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-start gap-2",
								children: [feedback.kind === "success" ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "mt-0.5 h-4 w-4 shrink-0 text-emerald-700" }) : feedback.kind === "warning" ? /* @__PURE__ */ import_jsx_runtime.jsx(Clock3, { className: "mt-0.5 h-4 w-4 shrink-0 text-amber-700" }) : /* @__PURE__ */ import_jsx_runtime.jsx(CircleAlert, { className: "mt-0.5 h-4 w-4 shrink-0 text-red-700" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0 flex-1 space-y-1",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold leading-snug",
											children: feedback.text
										}),
										feedback.reference && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[11px] opacity-80",
											children: ["Reference: ", feedback.reference]
										}),
										feedback.token && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1.5 rounded-lg bg-white/90 px-2.5 py-1.5 font-mono text-xs font-bold text-[#083D1F]",
											children: ["Token: ", feedback.token]
										}),
										feedback.pins && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "mt-1.5 rounded-lg bg-white/90 px-2.5 py-1.5 font-mono text-xs font-bold text-[#083D1F]",
											children: ["PIN: ", feedback.pins]
										})
									]
								})]
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-2.5 text-center text-[11px] text-slate-500",
							children: "Failed orders are automatically refunded to your wallet."
						})
					]
				})]
			}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "rounded-2xl border border-slate-200 bg-white p-5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-semibold text-[#083D1F]",
						children: "Your VTU orders & refunds"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: () => void loadOrders(),
						disabled: ordersLoading,
						className: "rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50",
						children: ordersLoading ? "Loading…" : "Refresh"
					})]
				}), orders.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "mt-4 text-sm text-slate-500",
					children: "No VTU orders yet. Buy airtime, data, cable TV, electricity, or exam PINs to see them here."
				}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "mt-4 space-y-2",
					children: orders.map((order) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-start justify-between gap-3 rounded-xl bg-slate-50 p-3.5 text-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-semibold text-slate-900",
								children: order.description
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "mt-0.5 text-slate-500",
								children: [
									"Ref: ",
									order.reference,
									" · ",
									formatDateTime(order.createdAt)
								]
							}),
							typeof order.metadataJson?.["token"] === "string" && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "mt-1 font-mono font-semibold text-[#083D1F]",
								children: ["Token: ", order.metadataJson["token"]]
							}),
							typeof order.metadataJson?.["pins"] === "string" && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "mt-1 font-mono font-semibold text-[#083D1F]",
								children: ["PIN: ", order.metadataJson["pins"]]
							})
						] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "text-right",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: `font-mono text-sm font-bold ${order.type === "refund" ? "text-emerald-700" : "text-slate-900"}`,
								children: [order.type === "refund" ? "+" : "-", formatNaira(order.amountKobo)]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: `mt-0.5 font-semibold uppercase ${order.status === "completed" ? "text-emerald-700" : order.status === "pending" ? "text-amber-700" : "text-red-700"}`,
								children: order.status
							})]
						})]
					}, order.id))
				})]
			})
		]
	});
};
// src/components/PdfSlipCanvasViewer.tsx
var PdfSlipCanvasViewer = ({ pdfBytes, blobUrl, title }) => {
	const containerRef = import_react.useRef(null);
	const [rendering, setRendering] = import_react.useState(true);
	const [pageCount, setPageCount] = import_react.useState(0);
	const [fallbackToIframe, setFallbackToIframe] = import_react.useState(false);
	import_react.useEffect(() => {
		let cancelled = false;
		let loadingTask = null;
		const container = containerRef.current;
		const renderPdf = async () => {
			if (!container) return;
			setRendering(true);
			setFallbackToIframe(false);
			setPageCount(0);
			container.replaceChildren();
			try {
				const [pdfjsLib, workerMod] = await Promise.all([__vitePreload(() => import("./pdf-vendor-BW9cHmUu.js").then((n) => n.n), __vite__mapDeps([0,1])), __vitePreload(() => import("./pdf-vendor-BW9cHmUu.js").then((n) => n.t), __vite__mapDeps([0,1]))]);
				if (cancelled) return;
				pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
				const dataCopy = pdfBytes.slice();
				loadingTask = pdfjsLib.getDocument({ data: dataCopy });
				const pdfDoc = await loadingTask.promise;
				if (cancelled) return;
				setPageCount(pdfDoc.numPages);
				const containerWidth = Math.max(280, Math.min(container.clientWidth || 680, 900));
				const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
				for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
					if (cancelled) return;
					const page = await pdfDoc.getPage(pageNum);
					const unscaledViewport = page.getViewport({ scale: 1 });
					const cssScale = (containerWidth - 16) / unscaledViewport.width;
					const renderViewport = page.getViewport({ scale: cssScale * dpr });
					const canvas = document.createElement("canvas");
					canvas.width = Math.floor(renderViewport.width);
					canvas.height = Math.floor(renderViewport.height);
					canvas.style.width = `${Math.floor(unscaledViewport.width * cssScale)}px`;
					canvas.style.height = `${Math.floor(unscaledViewport.height * cssScale)}px`;
					canvas.className = "block mx-auto bg-white shadow-sm rounded border border-slate-200 max-w-full h-auto";
					canvas.setAttribute("aria-label", `${title} — Page ${pageNum}`);
					container.appendChild(canvas);
					await page.render({
						canvas,
						viewport: renderViewport
					}).promise;
				}
			} catch {
				if (!cancelled) setFallbackToIframe(true);
			} finally {
				if (!cancelled) setRendering(false);
			}
		};
		renderPdf();
		return () => {
			cancelled = true;
			if (loadingTask) loadingTask.destroy().catch(() => void 0);
		};
	}, [pdfBytes, title]);
	if (fallbackToIframe) return /* @__PURE__ */ import_jsx_runtime.jsx("iframe", {
		src: blobUrl,
		title,
		className: "w-full h-[460px] sm:h-[580px] bg-white"
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "relative bg-slate-100 p-2 sm:p-3 min-h-[260px] max-h-[640px] overflow-y-auto",
		children: [
			rendering && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-col items-center justify-center gap-2 py-12 text-xs text-slate-600",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-5 h-5 animate-spin text-[#0D5C2F]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Rendering slip preview…" })]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				ref: containerRef,
				className: "space-y-3"
			}),
			!rendering && pageCount > 1 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
				className: "mt-2 text-center text-[11px] text-slate-500",
				children: [
					"Showing ",
					pageCount,
					" pages"
				]
			})
		]
	});
};
// src/components/ReceiptModal.tsx
var FIELD_LABELS = {
	verificationMode: "Mode",
	maskedId: "Masked Identifier",
	fullName: "Full Name",
	full_name: "Full Name",
	firstName: "First Name",
	firstname: "First Name",
	first_name: "First Name",
	lastName: "Last Name",
	last_name: "Last Name",
	surname: "Surname",
	middleName: "Middle Name",
	middlename: "Middle Name",
	middle_name: "Middle Name",
	dateOfBirth: "Date of Birth",
	date_of_birth: "Date of Birth",
	birthdate: "Date of Birth",
	birthstate: "Birth State",
	birthlga: "Birth LGA",
	gender: "Gender",
	phone: "Phone",
	telephoneno: "Phone",
	phoneMasked: "Masked Phone",
	address: "Address",
	residence_AdressLine1: "Address",
	residence_Town: "Town",
	state: "State",
	residence_state: "Residence State",
	self_origin_state: "State of Origin",
	lga: "LGA",
	residence_lga: "Residence LGA",
	self_origin_lga: "LGA of Origin",
	trackingId: "Tracking ID",
	tracking_id: "Tracking ID",
	transaction_id: "Provider Transaction ID",
	responseCode: "Response Code",
	enrollmentBank: "Enrollment Bank",
	enrollment_bank: "Enrollment Bank",
	companyName: "Company Name",
	company_name: "Company Name",
	rcNumber: "RC / BN Number",
	rc_number: "RC / BN Number",
	fullNameMatch: "Name Match",
	dobMatch: "Date of Birth Match",
	verificationStatus: "Provider Result Status",
	requestStatus: "Request Status",
	slipType: "Slip Format",
	verificationMethod: "Verification Method",
	validationType: "Validation Type",
	policyNote: "Refund Policy",
	trackingNote: "Status Note",
	referenceNote: "Notice",
	message: "Server Message"
};
var ReceiptModal = ({ receipt, onClose }) => {
	const [downloading, setDownloading] = import_react.useState(false);
	const [downloadMsg, setDownloadMsg] = import_react.useState(null);
	const [previewLoading, setPreviewLoading] = import_react.useState(false);
	const [previewBlobUrl, setPreviewBlobUrl] = import_react.useState(null);
	const [previewPdfBytes, setPreviewPdfBytes] = import_react.useState(null);
	const [previewSource, setPreviewSource] = import_react.useState(null);
	const [previewError, setPreviewError] = import_react.useState(null);
	const [previewFilename, setPreviewFilename] = import_react.useState(`SmartVarfy-${receipt.reference}-slip.pdf`);
	const canDownloadSlip = receipt.status === "succeeded" && !receipt.slipExpired;
	const isLive = receipt.environment !== "mock";
	const loadOfficialSlipPreview = import_react.useCallback(async () => {
		if (!canDownloadSlip) return;
		setPreviewLoading(true);
		setPreviewError(null);
		setPreviewSource(null);
		try {
			const headers = new Headers();
			headers.set("X-Requested-With", "SmartVarfy");
			const token = getAuthToken();
			if (token) headers.set("Authorization", `Bearer ${token}`);
			const url = receipt.slipPreviewUrl || `/api/customer/verifications/${encodeURIComponent(receipt.reference)}/slip?inline=1${isLive ? "&source=provider" : ""}`;
			const res = await fetch(url, {
				method: "GET",
				headers,
				credentials: "include"
			});
			if (!res.ok) {
				let msg = `Could not load slip preview (${res.status}).`;
				if ((res.headers.get("content-type") || "").includes("application/json")) {
					const json = await res.json().catch(() => ({}));
					if (json.error) msg = json.error;
				}
				setPreviewError(msg);
				return;
			}
			if (!(res.headers.get("content-type") || "").toLowerCase().includes("application/pdf")) {
				setPreviewError("Verification server did not return a PDF slip.");
				return;
			}
			const filenameMatch = (res.headers.get("content-disposition") || "").match(/filename="?([^";\n]+)"?/i);
			if (filenameMatch?.[1]) setPreviewFilename(filenameMatch[1].trim());
			const src = res.headers.get("x-slip-source") || null;
			const blob = await res.blob();
			const buffer = await blob.arrayBuffer();
			const bytes = new Uint8Array(buffer);
			const nextUrl = URL.createObjectURL(blob);
			setPreviewSource(src);
			setPreviewPdfBytes(bytes);
			setPreviewBlobUrl((prev) => {
				if (prev) URL.revokeObjectURL(prev);
				return nextUrl;
			});
		} catch (err) {
			setPreviewPdfBytes(null);
			setPreviewError(err instanceof Error ? err.message : "Unable to fetch official slip preview.");
		} finally {
			setPreviewLoading(false);
		}
	}, [
		canDownloadSlip,
		isLive,
		receipt.reference,
		receipt.slipPreviewUrl
	]);
	import_react.useEffect(() => {
		loadOfficialSlipPreview();
	}, [loadOfficialSlipPreview]);
	import_react.useEffect(() => {
		return () => {
			if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
		};
	}, [previewBlobUrl]);
	const handleDownloadOfficialSlip = async () => {
		setDownloadMsg(null);
		if (previewBlobUrl) {
			const link = document.createElement("a");
			link.href = previewBlobUrl;
			link.download = previewFilename;
			link.rel = "noopener";
			document.body.appendChild(link);
			link.click();
			link.remove();
			setDownloadMsg({
				kind: "success",
				text: previewSource?.startsWith("provider_pdf") ? `Downloaded official provider/NIMC slip (${previewFilename}).` : `Downloaded ${previewFilename}.`
			});
			return;
		}
		setDownloading(true);
		try {
			const url = receipt.slipDownloadUrl || `/api/customer/verifications/${encodeURIComponent(receipt.reference)}/slip${isLive ? "?source=provider" : ""}`;
			const result = await downloadAuthenticatedFile(url, previewFilename);
			setDownloadMsg({
				kind: "success",
				text: result.source?.startsWith("provider_pdf") ? `Downloaded official provider/NIMC slip (${result.filename}).` : `Downloaded ${result.filename}.`
			});
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Unable to download official slip PDF right now.";
			if (!previewError || previewError !== msg) setDownloadMsg({
				kind: "error",
				text: msg
			});
			if (!previewError) setPreviewError(msg);
		} finally {
			setDownloading(false);
		}
	};
	const handleDownloadReceiptPdf = async () => {
		setDownloadMsg(null);
		setDownloading(true);
		try {
			const result = await downloadAuthenticatedFile(`/api/customer/verifications/${encodeURIComponent(receipt.reference)}/slip?format=receipt`, `SmartVarfy-${receipt.reference}-receipt.pdf`);
			setDownloadMsg({
				kind: "success",
				text: `Downloaded transaction receipt (${result.filename}).`
			});
		} catch (err) {
			setDownloadMsg({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to download receipt PDF right now."
			});
		} finally {
			setDownloading(false);
		}
	};
	const handleDownloadJson = () => {
		const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `${receipt.reference}-receipt.json`;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 4e3);
	};
	const handlePrint = () => {
		window.print();
	};
	const isOfficialProviderPdf = Boolean(previewSource?.startsWith("provider_pdf"));
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-950/70 p-2 sm:p-4 overflow-y-auto",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "print-only-receipt w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-2 sm:my-auto",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "bg-[#0D5C2F] px-4 sm:px-6 py-4 text-white flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: onClose,
						"aria-label": "Back",
						className: "no-print inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold text-white min-h-[36px]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), "Back"]
					}), /* @__PURE__ */ import_jsx_runtime.jsx(BrandMark, { tone: "dark" })]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-2 no-print",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: handlePrint,
							className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/15 hover:bg-white/25 text-white whitespace-nowrap shrink-0 min-h-[36px]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Printer, { className: "w-3.5 h-3.5" }), "Print"]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: handleDownloadJson,
							className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/15 hover:bg-white/25 text-white whitespace-nowrap shrink-0 min-h-[36px]",
							children: "JSON"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: onClose,
							"aria-label": "Close receipt",
							className: "p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-white/10 min-h-[36px] min-w-[36px] flex items-center justify-center",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-4 h-4" })
						})
					]
				})]
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "p-4 sm:p-6 space-y-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "no-print flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] p-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "text-xs text-[#083D1F]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-bold flex items-center gap-1.5",
								children: [isOfficialProviderPdf ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "w-4 h-4 text-[#0D5C2F]" }) : /* @__PURE__ */ import_jsx_runtime.jsx(FileText, { className: "w-4 h-4 text-[#0D5C2F]" }), canDownloadSlip ? isLive ? "Official Verification Server Slip (NIMC / Provider PDF)" : `${receipt.slipType ? `${receipt.slipType.toUpperCase()} Slip` : "Test Slip"} Ready (Mock Mode)` : receipt.slipExpired ? "Slip Retention Expired" : "Transaction Receipt Ready (PDF)"]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-0.5 text-slate-600",
								children: canDownloadSlip ? isLive ? "Preview the exact PDF returned by the verification server below, then download it." : "Preview the mock test slip below, or connect your live Hubbu API key to receive official NIMC PDFs." : receipt.slipExpired ? "This slip passed its 30-day retention window. You can still download the payment receipt." : "Download a PDF copy of this transaction record."
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [canDownloadSlip && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: downloading || previewLoading,
								onClick: handleDownloadOfficialSlip,
								className: "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap min-h-[40px]",
								children: [downloading ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3.5 h-3.5" }), isLive ? "Download Official Slip (PDF)" : "Download Slip (PDF)"]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: downloading,
								onClick: handleDownloadReceiptPdf,
								className: "inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-[#0D5C2F] disabled:opacity-60 text-xs font-semibold text-[#083D1F] whitespace-nowrap min-h-[40px]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3.5 h-3.5" }), "Receipt PDF"]
							})]
						})]
					}),
					downloadMsg && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: `no-print rounded-lg px-3.5 py-2.5 text-xs flex items-center gap-2 border ${downloadMsg.kind === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-red-50 border-red-200 text-red-800"}`,
						children: [downloadMsg.kind === "success" ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "w-4 h-4 shrink-0 text-[#0D5C2F]" }) : /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "w-4 h-4 shrink-0 text-red-700" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: downloadMsg.text })]
					}),
					canDownloadSlip && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "no-print space-y-2.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-sm font-bold text-[#083D1F]",
									children: isLive ? "Verified Slip Preview (From Verification Server)" : "Slip Preview (Mock Mode)"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [previewBlobUrl && /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
										href: previewBlobUrl,
										target: "_blank",
										rel: "noopener noreferrer",
										className: "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 hover:border-[#0D5C2F] text-xs font-semibold text-[#083D1F]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, { className: "w-3.5 h-3.5" }), "Open Full Preview"]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: loadOfficialSlipPreview,
										disabled: previewLoading,
										className: "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 hover:border-[#0D5C2F] text-xs font-semibold text-slate-700 disabled:opacity-60",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `w-3.5 h-3.5 ${previewLoading ? "animate-spin" : ""}` }), "Refresh"]
									})]
								})]
							}),
							previewLoading && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-slate-200 bg-slate-50 h-64 flex flex-col items-center justify-center gap-2 text-xs text-slate-600",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-6 h-6 animate-spin text-[#0D5C2F]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Loading official verification slip preview…" })]
							}),
							!previewLoading && previewError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "w-4 h-4 shrink-0 mt-0.5 text-amber-700" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-semibold",
										children: "Official Verification Server Slip Not Available"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-0.5 text-amber-900",
										children: previewError
									})] })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: loadOfficialSlipPreview,
									className: "px-3.5 py-2 rounded-lg bg-[#0D5C2F] text-white font-semibold whitespace-nowrap self-start sm:self-auto",
									children: "Retry Slip"
								})]
							}),
							!previewLoading && previewBlobUrl && previewPdfBytes && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-slate-300 bg-slate-100 overflow-hidden",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(PdfSlipCanvasViewer, {
									pdfBytes: previewPdfBytes,
									blobUrl: previewBlobUrl,
									title: `Verified Slip Preview ${receipt.reference}`
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "px-3 py-2 text-[11px] text-slate-600 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
										"Source:",
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
											className: "text-[#083D1F]",
											children: isOfficialProviderPdf ? "Authentic PDF returned directly by Hubbu / NIMC server" : "Mock Test Slip PDF"
										})
									] }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-slate-500",
										children: [
											"Tap ",
											/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Download Official Slip (PDF)" }),
											" to save the exact unmodified PDF file."
										]
									})]
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs font-medium text-slate-500",
								children: receipt.slipType ? `${receipt.slipType.toUpperCase()} Slip · Verification Record` : "Verification Record"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "mt-1 font-display text-xl font-bold text-[#083D1F]",
								children: receipt.serviceName
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-1 font-mono text-xs text-slate-600 tabular-nums",
								children: receipt.reference
							})
						] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "text-left sm:text-right",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(StatusText, { status: receipt.status }),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1.5 font-mono text-lg font-semibold text-[#083D1F] tabular-nums",
									children: formatNaira(receipt.amountChargedKobo)
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-slate-500",
									children: formatDateTime(receipt.completedAt || receipt.createdAt)
								})
							]
						})]
					}),
					receipt.isMockResult && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-lg bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-xs text-amber-900",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "w-4 h-4 shrink-0 mt-0.5 text-amber-700" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-semibold",
							children: "Mock Testing Mode Output"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-0.5 text-amber-800",
							children: "This record was generated in isolated test mode before connecting live provider documentation and credentials. It is not a live government verification result."
						})] })]
					}),
					receipt.decryptionUnavailable && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-lg bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-xs text-amber-900",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "w-4 h-4 shrink-0 mt-0.5 text-amber-700" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
							"The saved encrypted summary could not be decoded after a server restart. Set a permanent ",
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "font-mono font-semibold",
								children: "ENCRYPTION_KEY"
							}),
							" in Settings → Secrets so future records remain permanently readable."
						] })]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-sm",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-slate-500",
									children: "Account Holder"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-medium text-slate-900",
									children: receipt.customerName
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-slate-500",
									children: receipt.customerEmail
								})
							] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: "Category / Environment"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-medium text-slate-900",
								children: [
									receipt.serviceCategory,
									" · ",
									receipt.environment.toUpperCase()
								]
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: "Masked Identifier"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-mono font-medium text-slate-900 tabular-nums",
								children: receipt.maskedIdentifier
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: "Provider Status"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-mono text-xs font-medium text-slate-900",
								children: receipt.providerStatus || "—"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "sm:col-span-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-slate-500",
									children: "Authorization Statement"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-slate-900",
									children: receipt.consentPurpose
								})]
							}),
							receipt.isRefundable === false && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "sm:col-span-2 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900",
								children: "Non-refundable service fee acknowledged at submission."
							})
						]
					}),
					(receipt.photoDataUrl || receipt.authorizedData && Object.keys(receipt.authorizedData).length > 0) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "pt-5 border-t border-slate-200",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-sm font-semibold text-[#083D1F] mb-3",
							children: "Verified Identity Summary"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-col sm:flex-row gap-4 items-start",
							children: [receipt.photoDataUrl && /* @__PURE__ */ import_jsx_runtime.jsx("img", {
								src: receipt.photoDataUrl,
								alt: "Verified portrait",
								className: "w-24 h-28 object-cover rounded-xl border border-slate-200 bg-slate-50 shrink-0"
							}), receipt.authorizedData && Object.keys(receipt.authorizedData).length > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("dl", {
								className: "flex-1 w-full divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden",
								children: Object.entries(receipt.authorizedData).map(([key, value]) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-col sm:flex-row sm:justify-between gap-1 px-4 py-2 text-xs sm:text-sm bg-white",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
										className: "text-slate-500",
										children: FIELD_LABELS[key] || key
									}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
										className: "font-medium text-slate-900 font-mono text-xs sm:text-sm sm:text-right break-words",
										children: typeof value === "boolean" ? value ? "Matched" : "Not Matched" : String(value ?? "—")
									})]
								}, key))
							})]
						})]
					}),
					receipt.errorMessage && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "rounded-lg bg-red-50 border border-red-200 p-3.5 text-xs text-red-800",
						children: receipt.errorMessage
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "inline-flex items-center gap-1.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "w-3.5 h-3.5 text-[#0D5C2F]" }), "Sensitive raw identifiers are masked per NDPC data minimization."]
						}), receipt.retentionExpiresAt && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "whitespace-nowrap",
							children: ["Retention ends ", new Date(receipt.retentionExpiresAt).toLocaleDateString("en-NG")]
						})]
					})
				]
			})]
		})
	});
};
// src/pages/CustomerPortal.tsx
var NIN_METHODS = [
	{
		id: "nin",
		label: "NIN Number"
	},
	{
		id: "phone",
		label: "Phone Number"
	},
	{
		id: "tracking_id",
		label: "Tracking ID"
	},
	{
		id: "demographic",
		label: "Demographic Information"
	}
];
var NIN_SLIPS = [
	{
		id: "regular",
		name: "Regular Slip",
		priceKobo: 15e3,
		note: "Includes PDF · Basic NIMC layout"
	},
	{
		id: "standard",
		name: "Standard Slip",
		priceKobo: 15e3,
		note: "Includes PDF · Improved front & back A4 layout"
	},
	{
		id: "premium",
		name: "Premium Slip",
		priceKobo: 15e3,
		note: "Includes PDF · Card layout with QR format"
	},
	{
		id: "vnin",
		name: "VNIN Slip",
		priceKobo: 16e3,
		note: "Includes PDF · Virtual NIN privacy slip"
	}
];
var VALIDATION_TYPES = [
	"No Record Found",
	"SIM Validation",
	"vNIN Validation",
	"Update Records Validation",
	"Bank Validation",
	"Modification Validation",
	"Photographic Error"
];
var NIN_SLIP_IMAGES = {
	regular: {
		src: "/assets/slips/regular.png",
		alt: "Regular Slip preview"
	},
	standard: {
		src: "/assets/slips/standard.png",
		alt: "Standard Slip preview"
	},
	premium: {
		src: "/assets/slips/premium.png",
		alt: "Premium Slip preview"
	},
	vnin: {
		src: "/assets/slips/vnin.png",
		alt: "VNIN Slip preview"
	}
};
var SlipPreview = ({ kind }) => {
	const slipImage = NIN_SLIP_IMAGES[kind];
	if (slipImage) return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "mx-auto flex aspect-[18/11] w-full max-w-[230px] items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 shadow-sm",
		children: /* @__PURE__ */ import_jsx_runtime.jsx("img", {
			src: slipImage.src,
			alt: slipImage.alt,
			className: "h-full w-full object-contain",
			loading: "lazy"
		})
	});
	const isPremium = kind === "bvn-premium";
	const isStandard = kind === "bvn-standard";
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		"aria-label": `${kind.replace("-", " ")} slip preview`,
		className: `relative mx-auto w-full max-w-[230px] overflow-hidden rounded-lg border border-slate-200 bg-white p-2.5 text-left shadow-sm ${isStandard ? "min-h-[112px]" : "min-h-[112px]"}`,
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: `-mx-2.5 -mt-2.5 mb-2 flex items-center justify-between px-2.5 py-2 ${isPremium ? "bg-[#0D5C2F]" : "bg-[#174B36]"}`,
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-1.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[8px] font-black text-white",
						children: "ID"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "text-[7px] font-bold tracking-[0.12em] text-white",
						children: "BANK VERIFICATION"
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
					className: "rounded bg-white/15 px-1.5 py-0.5 text-[6px] font-semibold text-white",
					children: "SAMPLE"
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex gap-2",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: `flex h-[52px] w-[40px] shrink-0 items-center justify-center rounded border text-[18px] border-emerald-100 bg-emerald-50 text-[#0D5C2F]`,
						children: /* @__PURE__ */ import_jsx_runtime.jsx(User, { className: "h-5 w-5" })
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0 flex-1 space-y-1.5 pt-0.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-1.5 w-3/4 rounded bg-slate-300" }),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-1 w-full rounded bg-slate-200" }),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-1 w-4/5 rounded bg-slate-200" }),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-1 w-2/3 rounded bg-slate-200" }),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "mt-1 h-1.5 w-1/2 rounded bg-emerald-100" })
						]
					}),
					isPremium && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "grid h-10 w-10 shrink-0 grid-cols-4 gap-px rounded border border-slate-200 bg-white p-1",
						children: Array.from({ length: 16 }, (_, i) => /* @__PURE__ */ import_jsx_runtime.jsx("span", { className: `rounded-[1px] ${[
							0,
							1,
							3,
							4,
							6,
							8,
							9,
							11,
							12,
							14,
							15
						].includes(i) ? "bg-slate-800" : "bg-slate-100"}` }, i))
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "mt-2 flex items-center justify-between border-t border-dashed border-slate-200 pt-1.5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-1 w-1/3 rounded bg-slate-200" }),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-1 w-1/4 rounded bg-slate-200" }),
					/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "text-[6px] font-semibold uppercase tracking-wide text-slate-400",
						children: isPremium ? "QR layout" : isStandard ? "A4 format" : "Basic format"
					})
				]
			})
		]
	});
};
function formatSlipLabel(slip) {
	if (!slip) return "Standard Slip";
	if (slip === "vnin") return "VNIN Slip";
	return `${slip.charAt(0).toUpperCase()}${slip.slice(1)} Slip`;
}
function isSlipExpired(retentionExpiresAt) {
	if (!retentionExpiresAt) return false;
	return new Date(retentionExpiresAt).getTime() < Date.now();
}
var CustomerPortal = ({ user, services, isMockMode, onRefreshUser, onLogout, onSwitchToAdmin, registerBackHandler }) => {
	const [tab, setTabState] = import_react.useState("overview");
	const [vtuSubTab, setVtuSubTab] = import_react.useState("data");
	const [tabHistory, setTabHistory] = import_react.useState([]);
	const [downloadingSlipRef, setDownloadingSlipRef] = import_react.useState(null);
	const [mobileNavOpen, setMobileNavOpen] = import_react.useState(false);
	const [hideBalance, setHideBalance] = import_react.useState(false);
	const [showConsentModal, setShowConsentModal] = import_react.useState(false);
	const setTab = import_react.useCallback((next) => {
		setTabState((prev) => {
			if (prev === next) return prev;
			setTabHistory((hist) => [...hist.slice(-20), prev]);
			return next;
		});
	}, []);
	const [wallet, setWallet] = import_react.useState({
		currency: "NGN",
		balanceKobo: 0,
		totalFundedKobo: 0,
		totalSpentKobo: 0
	});
	const [stats, setStats] = import_react.useState({
		total: 0,
		succeeded: 0,
		failed: 0,
		pending: 0
	});
	const [recentVerifications, setRecentVerifications] = import_react.useState([]);
	const [notifications, setNotifications] = import_react.useState([]);
	const [history, setHistory] = import_react.useState([]);
	const [historyFilter, setHistoryFilter] = import_react.useState("ALL");
	const [walletTx, setWalletTx] = import_react.useState([]);
	const [payments, setPayments] = import_react.useState([]);
	const [gatewayMode, setGatewayMode] = import_react.useState("sandbox_test");
	const [gatewayKeyNeedsResave, setGatewayKeyNeedsResave] = import_react.useState(false);
	const [dedicatedAccount, setDedicatedAccount] = import_react.useState(null);
	const [dvaProviders, setDvaProviders] = import_react.useState([]);
	const [dvaBankSlug, setDvaBankSlug] = import_react.useState("");
	const [dvaBvn, setDvaBvn] = import_react.useState("");
	const [dvaLinkedAccount, setDvaLinkedAccount] = import_react.useState("");
	const [dvaBankCode, setDvaBankCode] = import_react.useState("");
	const [dvaConsent, setDvaConsent] = import_react.useState(false);
	const [dvaLoading, setDvaLoading] = import_react.useState(false);
	const [loadingData, setLoadingData] = import_react.useState(false);
	const [activeReceipt, setActiveReceipt] = import_react.useState(null);
	const [lastCompletedRef, setLastCompletedRef] = import_react.useState(null);
	const [feedback, setFeedbackState] = import_react.useState(null);
	const setFeedback = import_react.useCallback((next) => {
		setFeedbackState(next);
		if (next) showToast({
			kind: next.kind,
			text: next.text
		});
	}, []);
	const handleBack = import_react.useCallback(() => {
		if (activeReceipt) {
			setActiveReceipt(null);
			return true;
		}
		if (showConsentModal) {
			setShowConsentModal(false);
			return true;
		}
		if (mobileNavOpen) {
			setMobileNavOpen(false);
			return true;
		}
		if (tabHistory.length > 0) {
			const prev = tabHistory[tabHistory.length - 1];
			setTabHistory((h) => h.slice(0, -1));
			setTabState(prev);
			return true;
		}
		if (tab !== "overview") {
			setTabState("overview");
			return true;
		}
		return false;
	}, [
		activeReceipt,
		showConsentModal,
		mobileNavOpen,
		tabHistory,
		tab
	]);
	import_react.useEffect(() => {
		if (!registerBackHandler) return;
		registerBackHandler(handleBack);
		return () => registerBackHandler(null);
	}, [registerBackHandler, handleBack]);
	const [ninMethod, setNinMethod] = import_react.useState("nin");
	const [ninSlip, setNinSlip] = import_react.useState("regular");
	const [ninFields, setNinFields] = import_react.useState({});
	const [ninPin, setNinPin] = import_react.useState("");
	const [ninConsent, setNinConsent] = import_react.useState(false);
	const [bvnSlip, setBvnSlip] = import_react.useState("standard");
	const [validationType, setValidationType] = import_react.useState(VALIDATION_TYPES[0]);
	const [valNin, setValNin] = import_react.useState("");
	const [valPin, setValPin] = import_react.useState("");
	const [valConsent, setValConsent] = import_react.useState(false);
	const [persTrackingId, setPersTrackingId] = import_react.useState("");
	const [persPin, setPersPin] = import_react.useState("");
	const [persNoRefundAck, setPersNoRefundAck] = import_react.useState(false);
	const [ipeTrackingId, setIpeTrackingId] = import_react.useState("");
	const [ipePin, setIpePin] = import_react.useState("");
	const [ipeNoRefundAck, setIpeNoRefundAck] = import_react.useState(false);
	const [selectedService, setSelectedService] = import_react.useState(null);
	const [formFields, setFormFields] = import_react.useState({});
	const [genericPin, setGenericPin] = import_react.useState("");
	const [genericConsent, setGenericConsent] = import_react.useState(false);
	const [submittingVerify, setSubmittingVerify] = import_react.useState(false);
	const [depositAmount, setDepositAmount] = import_react.useState("2000");
	const [fundingLoading, setFundingLoading] = import_react.useState(false);
	const [pendingPaymentRef, setPendingPaymentRef] = import_react.useState(null);
	const [paystackCheckoutUrl, setPaystackCheckoutUrl] = import_react.useState(null);
	const [profileForm, setProfileForm] = import_react.useState({
		fullName: user.fullName,
		phone: user.phone,
		companyName: user.companyName,
		profilePictureDataUrl: user.profilePictureDataUrl || ""
	});
	const [pwForm, setPwForm] = import_react.useState({
		currentPassword: "",
		newPassword: ""
	});
	const [pinForm, setPinForm] = import_react.useState({
		currentPin: "",
		currentPassword: "",
		newPin: "",
		confirmPin: ""
	});
	const [otpInput, setOtpInput] = import_react.useState("");
	const [previewOtp, setPreviewOtp] = import_react.useState(null);
	const [previewVerifyUrl, setPreviewVerifyUrl] = import_react.useState(null);
	const findService = import_react.useCallback((code) => services.find((s) => s.code === code) || null, [services]);
	const loadDashboard = import_react.useCallback(async () => {
		setLoadingData(true);
		try {
			const data = await apiRequest("/api/customer/dashboard");
			setWallet(data.wallet);
			setStats(data.stats);
			setRecentVerifications(data.recentVerifications);
			setNotifications(data.notifications);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not load dashboard."
			});
		} finally {
			setLoadingData(false);
		}
	}, []);
	const loadHistory = import_react.useCallback(async () => {
		try {
			const data = await apiRequest("/api/customer/verifications");
			setHistory(data.verifications);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not load history."
			});
		}
	}, []);
	const loadWallet = import_react.useCallback(async () => {
		try {
			const data = await apiRequest("/api/customer/wallet");
			setWallet(data.wallet);
			setWalletTx(data.transactions);
			setPayments(data.payments);
			setDedicatedAccount(data.dedicatedAccount || null);
			if (data.gateway.mode === "live_configured") try {
				const providerData = await apiRequest("/api/customer/wallet/dedicated-account/providers");
				setDvaProviders(providerData.providers);
				setDvaBankSlug((current) => current || providerData.providers[0]?.slug || "");
			} catch {
				setDvaProviders([]);
			}
			setGatewayMode(data.gateway.mode);
			setGatewayKeyNeedsResave(Boolean(data.gateway.keyNeedsResave));
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not load wallet."
			});
		}
	}, []);
	import_react.useEffect(() => {
		loadDashboard();
		if (tab === "history" || tab === "nin-verify" || tab === "ipe-clearance" || tab === "nin-personalisation") loadHistory();
		if (tab === "wallet") loadWallet();
	}, [
		tab,
		loadDashboard,
		loadHistory,
		loadWallet
	]);
	const openReceipt = async (reference) => {
		try {
			const data = await apiRequest(`/api/customer/verifications/${encodeURIComponent(reference)}`);
			setActiveReceipt(data.receipt);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not load receipt."
			});
		}
	};
	const downloadSlip = async (reference, format = "slip") => {
		setFeedback(null);
		setDownloadingSlipRef(reference);
		try {
			const qs = format === "receipt" ? "?format=receipt" : "";
			const res = await downloadAuthenticatedFile(`/api/customer/verifications/${encodeURIComponent(reference)}/slip${qs}`, `SmartVarfy-${reference}-${format}.pdf`);
			setFeedback({
				kind: "success",
				text: res.source?.startsWith("provider_pdf") ? `Downloaded official provider/NIMC slip (${res.filename}).` : `Downloaded ${res.filename}.`
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to download official slip PDF right now."
			});
		} finally {
			setDownloadingSlipRef(null);
		}
	};
	const openGenericService = (code) => {
		const svc = findService(code);
		if (!svc) {
			setFeedback({
				kind: "warning",
				text: "This service is not yet enabled by the administrator. Please check back later."
			});
			return;
		}
		setSelectedService(svc);
		setFormFields({});
		setGenericPin("");
		setGenericConsent(false);
		if (!isMockMode && svc.isProviderReady === false) setFeedback({
			kind: "warning",
			text: "This service is temporarily unavailable right now. Please try again shortly."
		});
		else setFeedback(null);
		setTab("verify");
	};
	const executeServiceSubmission = async (payload) => {
		if (!user.hasTransactionPin) {
			setFeedback({
				kind: "warning",
				text: "Please create your 4-digit Transaction PIN in Account & Profile → Change PIN before submitting requests."
			});
			setTab("account");
			return;
		}
		if (!/^\d{4}$/.test(payload.transactionPin)) {
			setFeedback({
				kind: "error",
				text: "Enter your 4-digit Transaction PIN."
			});
			return;
		}
		setFeedback(null);
		setSubmittingVerify(true);
		try {
			const res = await apiRequest("/api/customer/verifications", {
				method: "POST",
				body: JSON.stringify({
					serviceCode: payload.serviceCode,
					fields: payload.fields,
					consentAccepted: true,
					consentPurpose: payload.consentPurpose || "Data owner authorization confirmed",
					slipType: payload.slipType,
					verificationMethod: payload.verificationMethod,
					nonRefundableAccepted: payload.nonRefundableAccepted || false,
					transactionPin: payload.transactionPin,
					idempotencyKey: generateIdempotencyKey("ver")
				})
			});
			await Promise.all([loadDashboard(), loadHistory()]);
			payload.onReset?.();
			if (res.status === "succeeded") {
				const slipLabel = payload.slipType ? formatSlipLabel(payload.slipType) : "Verification Slip";
				setLastCompletedRef({
					reference: res.reference,
					label: slipLabel,
					isMock: res.isMockResult
				});
				setFeedback({
					kind: "success",
					text: `Request completed (Ref ${res.reference}). ${res.isMockResult ? "Mock test slip preview opened." : "Official verification slip preview opened — review and download."}`
				});
				await openReceipt(res.reference);
			} else if (res.status === "needs_reconciliation") setFeedback({
				kind: "warning",
				text: res.message || res.errorMessage || `Ref ${res.reference} is awaiting confirmation. Check status in History before retrying.`
			});
		} catch (err) {
			await Promise.all([loadDashboard(), loadHistory()]);
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Request failed."
			});
		} finally {
			setSubmittingVerify(false);
		}
	};
	const handleNinVerifySubmit = async (e) => {
		e.preventDefault();
		if (!ninConsent) {
			setFeedback({
				kind: "error",
				text: "Confirm that you have obtained authorization from the data owner."
			});
			return;
		}
		await executeServiceSubmission({
			serviceCode: "nin_verify",
			fields: ninFields,
			transactionPin: ninPin,
			slipType: ninSlip,
			verificationMethod: ninMethod,
			consentPurpose: "NIN Verification — Data owner authorization confirmed",
			onReset: () => {
				setNinFields({});
				setNinPin("");
				setNinConsent(false);
			}
		});
	};
	const handleNinValidationSubmit = async (e) => {
		e.preventDefault();
		if (!valConsent) {
			setFeedback({
				kind: "error",
				text: "Confirm that you have obtained authorization from the data owner."
			});
			return;
		}
		await executeServiceSubmission({
			serviceCode: "nin_validation",
			fields: {
				nin: valNin,
				validationType
			},
			transactionPin: valPin,
			verificationMethod: "validation",
			consentPurpose: `NIN Validation (${validationType})`,
			onReset: () => {
				setValNin("");
				setValPin("");
				setValConsent(false);
			}
		});
	};
	const handlePersonalizationSubmit = async (e) => {
		e.preventDefault();
		if (!persNoRefundAck) {
			setFeedback({
				kind: "error",
				text: "Confirm that you understand NIN Personalization is non-refundable."
			});
			return;
		}
		await executeServiceSubmission({
			serviceCode: "nin_personalisation",
			fields: { trackingId: persTrackingId },
			transactionPin: persPin,
			verificationMethod: "tracking_id",
			nonRefundableAccepted: true,
			consentPurpose: "NIN Personalization (Non-refundable policy accepted)",
			onReset: () => {
				setPersTrackingId("");
				setPersPin("");
				setPersNoRefundAck(false);
			}
		});
	};
	const handleIpeSubmit = async (e) => {
		e.preventDefault();
		if (!ipeNoRefundAck) {
			setFeedback({
				kind: "error",
				text: "Confirm that you understand IPE Clearance fees are non-refundable."
			});
			return;
		}
		await executeServiceSubmission({
			serviceCode: "ipe_clearance",
			fields: { trackingId: ipeTrackingId },
			transactionPin: ipePin,
			verificationMethod: "tracking_id",
			nonRefundableAccepted: true,
			consentPurpose: "IPE Clearance (Non-refundable policy accepted)",
			onReset: () => {
				setIpeTrackingId("");
				setIpePin("");
				setIpeNoRefundAck(false);
			}
		});
	};
	const handleGenericSubmit = async (e) => {
		e.preventDefault();
		if (!selectedService) return;
		if (!genericConsent) {
			setFeedback({
				kind: "error",
				text: "Confirm that you have obtained authorization from the data owner."
			});
			return;
		}
		await executeServiceSubmission({
			serviceCode: selectedService.code,
			fields: formFields,
			transactionPin: genericPin,
			verificationMethod: selectedService.category === "BVN" ? "bvn" : selectedService.category === "CAC" ? "rc" : "nin",
			slipType: selectedService.code === "bvn_verify" ? bvnSlip : void 0,
			nonRefundableAccepted: selectedService.isRefundable === false,
			consentPurpose: `${selectedService.name} — Data owner authorization confirmed`,
			onReset: () => {
				setFormFields({});
				setGenericPin("");
				setGenericConsent(false);
			}
		});
	};
	const handleReconcile = async (reference) => {
		try {
			const res = await apiRequest(`/api/customer/verifications/${encodeURIComponent(reference)}/reconcile`, { method: "POST" });
			setFeedback({
				kind: "success",
				text: res.message
			});
			await Promise.all([loadHistory(), loadDashboard()]);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Reconciliation failed."
			});
		}
	};
	const handleInitFunding = async (e) => {
		e.preventDefault();
		setFeedback(null);
		setFundingLoading(true);
		try {
			const amount = Number(depositAmount);
			const res = await apiRequest("/api/customer/wallet/initialize-funding", {
				method: "POST",
				body: JSON.stringify({ amountNaira: amount })
			});
			setPendingPaymentRef(res.payment.reference);
			try {
				sessionStorage.setItem("smartvarfy_pending_paystack_ref", res.payment.reference);
			} catch {}
			setPaystackCheckoutUrl(res.authorizationUrl || null);
			setFeedback({
				kind: "success",
				text: res.message
			});
			await loadWallet();
			if (res.authorizationUrl) window.location.assign(res.authorizationUrl);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not initialize Paystack funding."
			});
		} finally {
			setFundingLoading(false);
		}
	};
	const handleVerifyPaystack = import_react.useCallback(async (ref, silentIfUnpaid = false) => {
		setFundingLoading(true);
		try {
			const res = await apiRequest("/api/customer/wallet/verify-paystack", {
				method: "POST",
				body: JSON.stringify({ reference: ref })
			});
			setPendingPaymentRef(null);
			setPaystackCheckoutUrl(null);
			try {
				sessionStorage.removeItem("smartvarfy_pending_paystack_ref");
			} catch {}
			setFeedback({
				kind: "success",
				text: res.message
			});
			await Promise.all([loadWallet(), loadDashboard()]);
		} catch (err) {
			if (!silentIfUnpaid) setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Paystack verification failed."
			});
		} finally {
			setFundingLoading(false);
		}
	}, [loadWallet, loadDashboard]);
	const handleReconcilePendingPaystack = import_react.useCallback(async (silent = false) => {
		if (!silent) setFundingLoading(true);
		try {
			const res = await apiRequest("/api/customer/wallet/reconcile-pending", { method: "POST" });
			if (res.keyNeedsResave) setGatewayKeyNeedsResave(true);
			if (res.credited > 0) {
				setPendingPaymentRef(null);
				setPaystackCheckoutUrl(null);
				try {
					sessionStorage.removeItem("smartvarfy_pending_paystack_ref");
				} catch {}
				setFeedback({
					kind: "success",
					text: res.message
				});
				await Promise.all([loadWallet(), loadDashboard()]);
			} else if (!silent) setFeedback({
				kind: res.keyNeedsResave ? "warning" : "success",
				text: res.message
			});
		} catch (err) {
			if (!silent) setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to check pending deposits."
			});
		} finally {
			if (!silent) setFundingLoading(false);
		}
	}, [loadWallet, loadDashboard]);
	import_react.useEffect(() => {
		const params = new URLSearchParams(window.location.search);
		const refFromUrl = params.get("payment_ref") || params.get("reference") || params.get("trxref") || "";
		if (refFromUrl && /^[A-Za-z0-9_-]{5,80}$/.test(refFromUrl)) {
			setTabState("wallet");
			params.delete("payment_ref");
			params.delete("reference");
			params.delete("trxref");
			const nextSearch = params.toString();
			const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
			window.history.replaceState({}, "", nextUrl);
			handleVerifyPaystack(refFromUrl);
			return;
		}
		try {
			const savedRef = sessionStorage.getItem("smartvarfy_pending_paystack_ref");
			if (savedRef && /^[A-Za-z0-9_-]{5,80}$/.test(savedRef)) setPendingPaymentRef((prev) => prev || savedRef);
		} catch {}
	}, [handleVerifyPaystack]);
	import_react.useEffect(() => {
		if (!pendingPaymentRef && tab !== "wallet") return;
		let lastCheck = 0;
		const onFocusOrVisible = () => {
			if (document.visibilityState === "hidden") return;
			const now = Date.now();
			if (now - lastCheck < 1e4) return;
			lastCheck = now;
			if (pendingPaymentRef) handleVerifyPaystack(pendingPaymentRef, true);
			else if (tab === "wallet" && gatewayMode === "live_configured") handleReconcilePendingPaystack(true);
		};
		window.addEventListener("focus", onFocusOrVisible);
		document.addEventListener("visibilitychange", onFocusOrVisible);
		return () => {
			window.removeEventListener("focus", onFocusOrVisible);
			document.removeEventListener("visibilitychange", onFocusOrVisible);
		};
	}, [
		pendingPaymentRef,
		tab,
		gatewayMode,
		handleVerifyPaystack,
		handleReconcilePendingPaystack
	]);
	import_react.useEffect(() => {
		if (tab === "wallet" && gatewayMode === "live_configured") {
			if (payments.some((p) => p.status === "pending" && p.gateway === "paystack")) handleReconcilePendingPaystack(true);
		}
	}, [
		tab,
		gatewayMode,
		payments.length,
		handleReconcilePendingPaystack
	]);
	const handleRequestDedicatedAccount = async (e) => {
		e.preventDefault();
		if (!dvaConsent) {
			setFeedback({
				kind: "error",
				text: "Please confirm consent before sending your BVN-linked bank details to Paystack."
			});
			return;
		}
		if (!/^\d{11}$/.test(dvaBvn) || !/^\d{10}$/.test(dvaLinkedAccount) || !/^\d{3,10}$/.test(dvaBankCode)) {
			setFeedback({
				kind: "error",
				text: "Enter a valid 11-digit BVN, 10-digit linked bank account number and bank code."
			});
			return;
		}
		setDvaLoading(true);
		try {
			const result = await apiRequest("/api/customer/wallet/dedicated-account/request", {
				method: "POST",
				body: JSON.stringify({
					preferredBank: dvaBankSlug,
					bvn: dvaBvn,
					accountNumber: dvaLinkedAccount,
					bankCode: dvaBankCode,
					consentAccepted: true
				})
			});
			setDvaBvn("");
			setDvaLinkedAccount("");
			setDvaBankCode("");
			setDvaConsent(false);
			setFeedback({
				kind: "success",
				text: result.message
			});
			await loadWallet();
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Unable to request a dedicated bank account."
			});
		} finally {
			setDvaLoading(false);
		}
	};
	const handleConfirmSandboxPayment = async (ref) => {
		setFundingLoading(true);
		try {
			const res = await apiRequest("/api/customer/wallet/sandbox-confirm", {
				method: "POST",
				body: JSON.stringify({ reference: ref })
			});
			setPendingPaymentRef(null);
			setPaystackCheckoutUrl(null);
			try {
				sessionStorage.removeItem("smartvarfy_pending_paystack_ref");
			} catch {}
			setFeedback({
				kind: "success",
				text: res.message
			});
			await Promise.all([loadWallet(), loadDashboard()]);
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Confirmation failed."
			});
		} finally {
			setFundingLoading(false);
		}
	};
	const handleSaveProfile = async (e) => {
		e.preventDefault();
		try {
			await apiRequest("/api/auth/profile", {
				method: "PATCH",
				body: JSON.stringify(profileForm)
			});
			await onRefreshUser();
			setFeedback({
				kind: "success",
				text: "Profile updated."
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Update failed."
			});
		}
	};
	const handleSavePin = async (e) => {
		e.preventDefault();
		if (!/^\d{4}$/.test(pinForm.newPin)) {
			setFeedback({
				kind: "error",
				text: "New Transaction PIN must be exactly 4 digits."
			});
			return;
		}
		if (pinForm.newPin !== pinForm.confirmPin) {
			setFeedback({
				kind: "error",
				text: "New PIN and confirmation do not match."
			});
			return;
		}
		try {
			const res = await apiRequest("/api/auth/pin", {
				method: "POST",
				body: JSON.stringify({
					newPin: pinForm.newPin,
					currentPin: pinForm.currentPin,
					currentPassword: pinForm.currentPassword
				})
			});
			setPinForm({
				currentPin: "",
				currentPassword: "",
				newPin: "",
				confirmPin: ""
			});
			await onRefreshUser();
			setFeedback({
				kind: "success",
				text: res.message
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not update Transaction PIN."
			});
		}
	};
	const handleChangePassword = async (e) => {
		e.preventDefault();
		try {
			const res = await apiRequest("/api/auth/change-password", {
				method: "POST",
				body: JSON.stringify(pwForm)
			});
			setPwForm({
				currentPassword: "",
				newPassword: ""
			});
			setFeedback({
				kind: "success",
				text: res.message
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Password change failed."
			});
		}
	};
	const handleRequestOtp = async () => {
		try {
			const res = await apiRequest("/api/auth/request-verification-code", { method: "POST" });
			setPreviewOtp(res.previewVerificationCode || null);
			setPreviewVerifyUrl(res.previewVerificationUrl || null);
			setFeedback({
				kind: res.delivered === false ? "warning" : "success",
				text: res.message
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Could not send code."
			});
		}
	};
	const handleVerifyOtp = async (e) => {
		e.preventDefault();
		try {
			const res = await apiRequest("/api/auth/verify-code", {
				method: "POST",
				body: JSON.stringify({
					code: otpInput,
					channel: "email"
				})
			});
			setOtpInput("");
			setPreviewOtp(null);
			setPreviewVerifyUrl(null);
			await onRefreshUser();
			setFeedback({
				kind: "success",
				text: res.message
			});
		} catch (err) {
			setFeedback({
				kind: "error",
				text: err instanceof Error ? err.message : "Invalid code."
			});
		}
	};
	const handleMarkNotificationsRead = async () => {
		await apiRequest("/api/customer/notifications/mark-read", { method: "POST" });
		await loadDashboard();
	};
	const bellNotifications = notifications.filter((n) => isAllowedBellNotification(n.title, n.message));
	const unreadCount = bellNotifications.filter((n) => !n.isRead).length;
	const ninRecent = history.filter((h) => h.serviceCode === "nin_verify" || h.serviceCategory === "NIN").slice(0, 15);
	const ipeRecent = history.filter((h) => h.serviceCode === "ipe_clearance").slice(0, 15);
	const persRecent = history.filter((h) => h.serviceCode === "nin_personalisation").slice(0, 15);
	const filteredHistory = history.filter((h) => {
		if (historyFilter === "PENDING") return h.status === "pending" || h.status === "processing" || h.status === "needs_reconciliation";
		if (historyFilter === "SUCCEEDED" || historyFilter === "SLIPS") return h.status === "succeeded";
		if (historyFilter === "FAILED") return h.status === "failed";
		if (historyFilter === "PERSONALISATION") return h.serviceCode === "nin_personalisation";
		if (historyFilter === "IPE") return h.serviceCode === "ipe_clearance";
		if (historyFilter === "NIN") return h.serviceCategory === "NIN";
		if (historyFilter === "BVN") return h.serviceCategory === "BVN";
		if (historyFilter === "CAC") return h.serviceCategory === "CAC";
		return true;
	});
	const activeSlipPrice = NIN_SLIPS.find((s) => s.id === ninSlip)?.priceKobo || 15e3;
	const validationService = findService("nin_validation");
	const personalisationService = findService("nin_personalisation");
	const ipeService = findService("ipe_clearance");
	const navItems = [
		{
			id: "overview",
			label: "Dashboard",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(LayoutDashboard, { className: "w-4 h-4" })
		},
		{
			id: "megadata4u",
			label: "Virtual Purchases",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(Smartphone, { className: "w-4 h-4" })
		},
		{
			id: "nin-verify",
			label: "NIN Verification",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(IdCard, { className: "w-4 h-4" })
		},
		{
			id: "nin-validation",
			label: "NIN Validation",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(SearchCheck, { className: "w-4 h-4" })
		},
		{
			id: "nin-personalisation",
			label: "Personalization",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(FileBadge2, { className: "w-4 h-4" })
		},
		{
			id: "ipe-clearance",
			label: "IPE Clearance",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "w-4 h-4" })
		},
		{
			id: "wallet",
			label: "Wallet & Funding",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(Wallet, { className: "w-4 h-4" })
		},
		{
			id: "history",
			label: "History & Slips",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(History, { className: "w-4 h-4" })
		},
		{
			id: "developer-api",
			label: "Developer API",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(CodeXml, { className: "w-4 h-4" })
		},
		{
			id: "account",
			label: "Account & PIN",
			icon: /* @__PURE__ */ import_jsx_runtime.jsx(User, { className: "w-4 h-4" })
		}
	];
	const pageTitle = tab === "verify" ? selectedService?.name || "Service Request" : navItems.find((n) => n.id === tab)?.label || "Dashboard";
	const SidebarContent = /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "flex flex-col h-full bg-[#083D1F] text-white",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "h-16 px-5 flex items-center justify-between border-b border-white/10",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(BrandMark, { tone: "dark" }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => setMobileNavOpen(false),
					"aria-label": "Close navigation",
					className: "lg:hidden p-1.5 text-emerald-100 hover:text-white",
					children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-5 h-5" })
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "px-4 py-4 border-b border-white/10",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-[11px] text-emerald-200/80",
						children: "Wallet Balance"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-0.5 font-mono text-xl font-bold text-white tabular-nums",
						children: hideBalance ? "••••••" : formatNaira(wallet.balanceKobo)
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "mt-2.5 grid grid-cols-2 gap-2 rounded-lg bg-white/10 px-2.5 py-2 text-[10px] text-emerald-100",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "block text-emerald-200/75",
								children: "Total Funded"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("strong", {
								className: "font-mono text-[11px] font-semibold text-white tabular-nums truncate block",
								children: hideBalance ? "••••" : formatNaira(wallet.totalFundedKobo)
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0 border-l border-white/15 pl-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "block text-emerald-200/75",
								children: "Total Spent"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("strong", {
								className: "font-mono text-[11px] font-semibold text-white tabular-nums truncate block",
								children: hideBalance ? "••••" : formatNaira(wallet.totalSpentKobo)
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: () => {
							setTab("wallet");
							setMobileNavOpen(false);
						},
						className: "mt-2.5 w-full py-2 rounded-lg bg-white text-[#0D5C2F] hover:bg-emerald-50 text-xs font-semibold transition-colors",
						children: "Fund Wallet"
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("nav", {
				className: "flex-1 overflow-y-auto p-3 space-y-1",
				children: [navItems.map((item) => {
					const active = tab === item.id;
					return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => {
							setTab(item.id);
							setMobileNavOpen(false);
						},
						className: `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left min-h-[42px] ${active ? "bg-white/15 text-white" : "text-emerald-100/85 hover:bg-white/10 hover:text-white"}`,
						children: [item.icon, /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "truncate",
							children: item.label
						})]
					}, item.id);
				}), onSwitchToAdmin && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: onSwitchToAdmin,
					className: "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-200 hover:bg-white/10 transition-colors text-left mt-3 border-t border-white/10 pt-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "w-4 h-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Admin Console" })]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "mx-3 mb-3 rounded-xl bg-white/10 p-3 text-[11px] text-emerald-50 space-y-1.5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2 font-semibold text-white",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(MessageCircle, { className: "w-3.5 h-3.5 text-emerald-200 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Need help?" })]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-emerald-100/85 leading-snug",
						children: "Questions on verifications or wallet funding? Reach our support desk."
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "truncate",
						children: ["Email: ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "font-semibold text-white",
							children: "support@smartvarfy.com.ng"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
						"WhatsApp:",
						" ",
						/* @__PURE__ */ import_jsx_runtime.jsx("a", {
							href: "https://wa.me/2348137663316",
							target: "_blank",
							rel: "noopener noreferrer",
							className: "font-semibold text-white underline hover:text-emerald-100",
							children: "+234 813 766 3316"
						})
					] })
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "p-4 border-t border-white/10 space-y-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx(PWAInstallButton, { variant: "sidebar" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between gap-2 text-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-semibold text-white truncate",
							children: user.fullName
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-emerald-200/80 truncate",
							children: user.email
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onLogout,
						"aria-label": "Sign out",
						className: "p-2 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 shrink-0",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(LogOut, { className: "w-4 h-4" })
					})]
				})]
			})
		]
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "min-h-screen bg-[#F3F6F4] flex text-[#0F2318]",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("aside", {
				className: "hidden lg:block w-64 shrink-0 sticky top-0 h-screen",
				children: SidebarContent
			}),
			mobileNavOpen && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "fixed inset-0 z-50 lg:hidden flex",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "w-72 max-w-[85vw] h-full shadow-2xl",
					children: SidebarContent
				}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					"aria-label": "Close drawer backdrop",
					onClick: () => setMobileNavOpen(false),
					className: "flex-1 bg-black/55"
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex-1 min-w-0 flex flex-col",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("header", {
						className: "sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 min-w-0",
							children: [tab !== "overview" ? /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: handleBack,
								"aria-label": "Go back",
								className: "inline-flex items-center gap-1 px-2.5 py-2 -ml-2 rounded-lg text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1] min-h-[40px] shrink-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-4 h-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "hidden sm:inline",
									children: "Back"
								})]
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setMobileNavOpen(true),
								"aria-label": "Open menu",
								className: "lg:hidden p-2 -ml-2 text-slate-700 hover:text-[#083D1F] min-h-[44px] min-w-[44px] flex items-center justify-center",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(Menu, { className: "w-5 h-5" })
							}), /* @__PURE__ */ import_jsx_runtime.jsx("h1", {
								className: "font-display text-lg font-bold text-[#083D1F] truncate",
								children: pageTitle
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-3 shrink-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(NotificationBellMenu, {
								serverNotifications: notifications,
								onMarkServerRead: handleMarkNotificationsRead,
								onRefreshServer: loadDashboard,
								footerLabel: "Open Account & All Notifications",
								onFooterClick: () => setTab("account")
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "hidden sm:block text-right leading-tight",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs font-semibold text-[#083D1F] truncate max-w-[140px]",
									children: user.fullName
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-slate-500",
									children: "Customer Account"
								})]
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("main", {
						className: "flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6 pb-20 lg:pb-10",
						children: [
							!user.hasTransactionPin && tab !== "account" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl bg-amber-50 border border-amber-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "w-4 h-4 shrink-0 mt-0.5 text-amber-700" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-semibold",
										children: "Set Your 4-Digit Transaction PIN:"
									}), " Required before submitting any NIN, BVN, Validation, Personalization, or IPE Clearance request."] })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setTab("account"),
									className: "px-3.5 py-2 rounded-lg bg-[#0D5C2F] text-white font-semibold whitespace-nowrap self-start sm:self-auto",
									children: "Create PIN"
								})]
							}),
							isMockMode && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "w-4 h-4 shrink-0 mt-0.5 text-amber-700" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-semibold",
										children: "Test Mode Active:"
									}),
									" Connect live Hubbu endpoint paths in Admin Console → API Management. Numbers ending in ",
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono font-semibold",
										children: "9999"
									}),
									" simulate a failure; ",
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono font-semibold",
										children: "8888"
									}),
									" simulate timeout reconciliation."
								] })]
							}),
							lastCompletedRef && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl bg-[#EEF6F1] border border-[#0D5C2F]/30 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "text-xs text-[#083D1F]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-bold flex items-center gap-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "w-4 h-4 text-[#0D5C2F]" }), lastCompletedRef.isMock ? `${lastCompletedRef.label} Ready (Mock)` : `Official ${lastCompletedRef.label} Ready`]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-mono text-[11px] text-slate-600 mt-0.5",
										children: ["Ref: ", lastCompletedRef.reference]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => openReceipt(lastCompletedRef.reference),
											className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] text-white text-xs font-semibold",
											children: "Preview Official Slip"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											disabled: downloadingSlipRef === lastCompletedRef.reference,
											onClick: () => downloadSlip(lastCompletedRef.reference, "slip"),
											className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#0D5C2F]/40 hover:border-[#0D5C2F] text-xs font-semibold text-[#083D1F] disabled:opacity-60",
											children: [downloadingSlipRef === lastCompletedRef.reference ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3.5 h-3.5" }), "Download PDF"]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => setLastCompletedRef(null),
											"aria-label": "Dismiss download banner",
											className: "p-1 text-slate-500 hover:text-slate-800",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-4 h-4" })
										})
									]
								})]
							}),
							tab === "overview" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-6",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-col sm:flex-row sm:items-end justify-between gap-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
											className: "font-display text-2xl sm:text-3xl font-bold text-[#083D1F]",
											children: ["Welcome back, ", user.fullName]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-1 text-xs text-slate-600",
											children: user.lastLoginAt ? `Last login: ${formatDateTime(user.lastLoginAt)}` : `Signed in as ${user.email}`
										})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: loadDashboard,
											disabled: loadingData,
											className: "inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#083D1F] self-start min-h-[36px]",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `w-3.5 h-3.5 ${loadingData ? "animate-spin" : ""}` }), "Refresh Balance"]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-[#0D5C2F] text-white px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between sm:justify-start gap-3 min-w-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[11px] font-medium text-emerald-100/90",
													children: "Wallet Balance"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "font-mono text-2xl sm:text-[1.7rem] font-bold tracking-tight tabular-nums leading-tight",
													children: hideBalance ? "₦ ••••••" : formatNaira(wallet.balanceKobo)
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => setHideBalance((v) => !v),
												"aria-label": hideBalance ? "Show wallet balance" : "Hide wallet balance",
												className: "p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0",
												children: hideBalance ? /* @__PURE__ */ import_jsx_runtime.jsx(Eye, { className: "w-4 h-4" }) : /* @__PURE__ */ import_jsx_runtime.jsx(EyeOff, { className: "w-4 h-4" })
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-2 shrink-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => setTab("wallet"),
												className: "flex-1 sm:flex-initial py-2 px-4 rounded-lg bg-white text-[#0D5C2F] hover:bg-emerald-50 text-xs font-bold transition-colors whitespace-nowrap",
												children: "Fund Wallet"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => setTab("wallet"),
												className: "flex-1 sm:flex-initial py-2 px-3.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap",
												children: "Funding History"
											})]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-8",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "flex items-center justify-between gap-3",
												children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
													className: "font-display text-lg font-bold text-[#083D1F]",
													children: "All Services"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs text-slate-500 mt-0.5",
													children: "Select any identity service or account tool below."
												})] })
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "space-y-3",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
													className: "font-display text-sm font-semibold text-[#083D1F]",
													children: "NIMC / NIN Services"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/nin-card.png",
															imageAlt: "NIN Verification card",
															imageVariant: "card",
															label: "NIN Verification",
															sub: "From ₦150",
															onClick: () => setTab("nin-verify")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/nin-validation.png",
															imageAlt: "NIN Validation",
															label: "NIN Validation",
															sub: validationService ? formatNaira(validationService.priceKobo) : "₦999",
															onClick: () => setTab("nin-validation")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/nin-modification.png",
															imageAlt: "NIN Modification",
															label: "NIN Modification",
															sub: "Data update",
															onClick: () => openGenericService("nin_modification")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/personalization.png",
															imageAlt: "NIN Personalization",
															label: "Personalization",
															sub: personalisationService ? formatNaira(personalisationService.priceKobo) : "₦230",
															onClick: () => setTab("nin-personalisation")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/ipe-clearance.png",
															imageAlt: "IPE Clearance",
															label: "IPE Clearance",
															sub: ipeService ? formatNaira(ipeService.priceKobo) : "₦499",
															onClick: () => setTab("ipe-clearance")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/slip-history.png",
															imageAlt: "Slip History",
															label: "Slip History",
															sub: "Download PDF",
															onClick: () => {
																setHistoryFilter("NIN");
																setTab("history");
															}
														})
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "space-y-3 pt-4 border-t border-slate-100",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center justify-between gap-3",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
														className: "font-display text-sm font-semibold text-[#083D1F]",
														children: "Virtual Purchases"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: () => {
															setVtuSubTab("data");
															setTab("megadata4u");
														},
														className: "text-xs font-semibold text-[#0D5C2F] hover:underline",
														children: "Open all"
													})]
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/data.png",
															imageAlt: "Buy Data",
															label: "Data Bundles",
															sub: "MTN · Airtel · Glo",
															onClick: () => {
																setVtuSubTab("data");
																setTab("megadata4u");
															}
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/airtime.png",
															imageAlt: "Airtime TopUp",
															label: "Airtime",
															sub: "From ₦50",
															onClick: () => {
																setVtuSubTab("airtime");
																setTab("megadata4u");
															}
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/cable.png",
															imageAlt: "Cable TV Subscription",
															label: "Cable TV",
															sub: "GOtv · DStv",
															onClick: () => {
																setVtuSubTab("cable");
																setTab("megadata4u");
															}
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/electricity.png",
															imageAlt: "Electricity Bills",
															label: "Electricity",
															sub: "Prepaid/Postpaid",
															onClick: () => {
																setVtuSubTab("electricity");
																setTab("megadata4u");
															}
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/exam.png",
															imageAlt: "Exam Result Checker",
															label: "Exam PINs",
															sub: "WAEC · NECO",
															onClick: () => {
																setVtuSubTab("exam");
																setTab("megadata4u");
															}
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/vtu-orders.png",
															imageAlt: "VTU Orders",
															label: "VTU Orders",
															sub: "Tokens & history",
															onClick: () => {
																setVtuSubTab("history");
																setTab("megadata4u");
															}
														})
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "space-y-3 pt-4 border-t border-slate-100",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
													className: "font-display text-sm font-semibold text-[#083D1F]",
													children: "BVN Services"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/bvn-card.png",
															imageAlt: "BVN Verification card",
															imageVariant: "card",
															label: "BVN Verification",
															sub: "Verify 11-digit BVN",
															onClick: () => openGenericService("bvn_verify")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/bvn-retrieve.png",
															imageAlt: "BVN Retrieve",
															label: "BVN Retrieve",
															sub: "Lookup BVN",
															onClick: () => openGenericService("bvn_retrieval")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/bvn-modification.png",
															imageAlt: "BVN Modification",
															label: "BVN Modification",
															sub: "Record correction",
															onClick: () => openGenericService("bvn_modification")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/bvn-match.png",
															imageAlt: "BVN Info Match",
															label: "BVN Info Match",
															sub: "Name & DOB check",
															onClick: () => openGenericService("bvn_info_match")
														})
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "space-y-3 pt-4 border-t border-slate-100",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
													className: "font-display text-sm font-semibold text-[#083D1F]",
													children: "CAC Services"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
													className: "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5",
													children: /* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
														imageSrc: "/assets/services/cac-verify.png",
														imageAlt: "CAC Verification",
														label: "CAC Verification",
														sub: "RC / BN Lookup",
														onClick: () => openGenericService("cac_verify")
													})
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "space-y-3 pt-4 border-t border-slate-100",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
													className: "font-display text-sm font-semibold text-[#083D1F]",
													children: "Account & Profile"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2.5",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/profile.png",
															imageAlt: "My Profile",
															label: "My Profile",
															onClick: () => setTab("account")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/change-pin.png",
															imageAlt: "Change PIN",
															label: "Change PIN",
															onClick: () => setTab("account")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/developer-api.png",
															imageAlt: "Developer API",
															label: "Developer API",
															onClick: () => setTab("developer-api")
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/history.png",
															imageAlt: "History",
															label: "History",
															onClick: () => {
																setHistoryFilter("ALL");
																setTab("history");
															}
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx(ServiceTile, {
															imageSrc: "/assets/services/personalization-history.png",
															imageAlt: "Personalization History",
															label: "Personalization History",
															onClick: () => {
																setHistoryFilter("PERSONALISATION");
																setTab("history");
															}
														})
													]
												})]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-2 lg:grid-cols-4 gap-3",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												onClick: () => {
													setHistoryFilter("ALL");
													setTab("history");
												},
												className: "group rounded-2xl bg-white border border-slate-200 hover:border-[#0D5C2F] hover:shadow-sm p-4 text-left transition-all",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-xs font-medium text-slate-500",
														children: "Total Verifications"
													}), /* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "w-3.5 h-3.5 text-slate-300 group-hover:text-[#0D5C2F] transition-colors" })]
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-bold text-[#083D1F] tabular-nums",
													children: stats.total
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												onClick: () => {
													setHistoryFilter("PENDING");
													setTab("history");
												},
												className: "group rounded-2xl bg-white border border-slate-200 hover:border-amber-500 hover:shadow-sm p-4 text-left transition-all",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-xs font-medium text-slate-500",
														children: "Pending Requests"
													}), /* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "w-3.5 h-3.5 text-slate-300 group-hover:text-amber-600 transition-colors" })]
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-bold text-amber-700 tabular-nums",
													children: stats.pending
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												onClick: () => {
													setHistoryFilter("SUCCEEDED");
													setTab("history");
												},
												className: "group rounded-2xl bg-white border border-slate-200 hover:border-[#0D5C2F] hover:shadow-sm p-4 text-left transition-all",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-xs font-medium text-slate-500",
														children: "Succeeded"
													}), /* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "w-3.5 h-3.5 text-slate-300 group-hover:text-[#0D5C2F] transition-colors" })]
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-bold text-[#0D5C2F] tabular-nums",
													children: stats.succeeded
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												onClick: () => {
													setHistoryFilter("FAILED");
													setTab("history");
												},
												className: "group rounded-2xl bg-white border border-slate-200 hover:border-red-400 hover:shadow-sm p-4 text-left transition-all",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-xs font-medium text-slate-500",
														children: "Failed"
													}), /* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "w-3.5 h-3.5 text-slate-300 group-hover:text-red-600 transition-colors" })]
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1.5 font-mono text-2xl font-bold text-red-700 tabular-nums",
													children: stats.failed
												})]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-white border border-slate-200 overflow-hidden",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "px-5 py-4 border-b border-slate-200 flex items-center justify-between",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "font-display text-sm font-bold text-[#083D1F]",
												children: "Recent Activity"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => {
													setHistoryFilter("ALL");
													setTab("history");
												},
												className: "text-xs font-semibold text-[#0D5C2F] hover:underline",
												children: "View all"
											})]
										}), recentVerifications.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "p-6 text-sm text-slate-500",
											children: "No requests yet. Fund your wallet and select any service above."
										}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "divide-y divide-slate-100",
											children: recentVerifications.slice(0, 8).map((item) => {
												const expired = isSlipExpired(item.retentionExpiresAt);
												return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "px-5 py-3.5 hover:bg-[#F3F6F4] flex flex-wrap items-center justify-between gap-3",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
														type: "button",
														onClick: () => openReceipt(item.reference),
														className: "min-w-0 text-left flex-1",
														children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
															className: "text-sm font-semibold text-[#083D1F] truncate",
															children: [item.serviceName, item.slipType ? ` · ${formatSlipLabel(item.slipType)}` : ""]
														}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
															className: "text-xs font-mono text-slate-500 truncate",
															children: [
																item.maskedIdentifier,
																" · ",
																formatDateTime(item.createdAt)
															]
														})]
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "flex items-center gap-3 shrink-0",
														children: [item.status === "succeeded" && !expired && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
															type: "button",
															disabled: downloadingSlipRef === item.reference,
															onClick: () => downloadSlip(item.reference, "slip"),
															className: "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] text-white text-xs font-semibold disabled:opacity-60",
															children: [downloadingSlipRef === item.reference ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-3 h-3 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3 h-3" }), "Slip PDF"]
														}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
															type: "button",
															onClick: () => openReceipt(item.reference),
															className: "text-right space-y-0.5",
															children: [/* @__PURE__ */ import_jsx_runtime.jsx(StatusText, { status: item.status }), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
																className: "font-mono text-xs font-semibold text-slate-700 tabular-nums",
																children: formatNaira(item.amountChargedKobo)
															})]
														})]
													})]
												}, item.reference);
											})
										})]
									})
								]
							}),
							tab === "megadata4u" && /* @__PURE__ */ import_jsx_runtime.jsx(CustomerVtuPanel, {
								walletBalanceKobo: wallet.balanceKobo,
								initialTab: vtuSubTab,
								onGoToWallet: () => setTab("wallet"),
								onGoToAccount: () => setTab("account"),
								onBalanceChanged: loadDashboard
							}),
							tab === "nin-verify" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-6",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-4",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: handleBack,
											className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), " Back to Dashboard"]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-xs text-slate-600",
											children: ["Balance: ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono font-bold text-[#083D1F] tabular-nums",
												children: formatNaira(wallet.balanceKobo)
											})]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-6",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
												className: "font-display text-2xl font-bold text-[#083D1F]",
												children: "NIN Verification"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-1 text-sm text-slate-600 max-w-2xl",
												children: "Verify a National Identification Number (NIN) using your preferred method. Select a slip type, provide the required details, confirm authorization and enter your 4-digit transaction PIN."
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "space-y-2.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs font-semibold text-slate-700",
													children: "1. Choose Verification Method"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
													className: "grid grid-cols-2 sm:grid-cols-4 gap-2.5",
													children: NIN_METHODS.map((m) => {
														const active = ninMethod === m.id;
														return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
															type: "button",
															onClick: () => {
																setNinMethod(m.id);
																if (m.id === "demographic") setNinSlip("premium");
																setNinFields({});
															},
															className: `px-3.5 py-3 rounded-xl text-xs font-semibold border transition-colors min-h-[44px] ${active ? "bg-[#0D5C2F] text-white border-[#0D5C2F]" : "bg-white text-slate-800 border-slate-200 hover:border-[#0D5C2F]"}`,
															children: m.label
														}, m.id);
													})
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "space-y-2.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs font-semibold text-slate-700",
													children: "2. Select Slip Type"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
													className: "grid grid-cols-2 lg:grid-cols-4 gap-2.5",
													children: NIN_SLIPS.filter((s) => ninMethod !== "demographic" || s.id === "premium").map((s) => {
														const active = ninSlip === s.id;
														return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
															type: "button",
															"aria-pressed": active,
															onClick: () => setNinSlip(s.id),
															className: `rounded-xl p-3 border text-left transition-all space-y-2 ${active ? "bg-[#EEF6F1] border-[#0D5C2F] ring-2 ring-[#0D5C2F]/20 shadow-sm" : "bg-white border-slate-200 hover:border-[#0D5C2F]/50"}`,
															children: [
																/* @__PURE__ */ import_jsx_runtime.jsx(SlipPreview, { kind: s.id }),
																/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
																	className: "flex items-start justify-between gap-2",
																	children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
																		className: "font-display text-sm font-bold text-[#083D1F]",
																		children: s.name
																	}), active && /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 shrink-0 text-[#0D5C2F]" })]
																}),
																/* @__PURE__ */ import_jsx_runtime.jsx("p", {
																	className: "font-mono text-lg font-bold text-[#0D5C2F] tabular-nums",
																	children: formatNaira(s.priceKobo)
																}),
																/* @__PURE__ */ import_jsx_runtime.jsx("p", {
																	className: "text-[11px] font-medium text-slate-600",
																	children: s.note
																})
															]
														}, s.id);
													})
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
												onSubmit: handleNinVerifySubmit,
												className: "pt-5 border-t border-slate-200 space-y-4",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
														children: [
															ninMethod === "nin" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																className: "block text-xs font-semibold text-slate-700 mb-1.5",
																children: "NIN Number"
															}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																type: "text",
																required: true,
																maxLength: 11,
																inputMode: "numeric",
																placeholder: "Enter 11-digit NIN",
																value: ninFields.nin || "",
																onChange: (e) => setNinFields({ nin: e.target.value.replace(/\D/g, "") }),
																className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none focus:ring-2 focus:ring-[#0D5C2F]/15"
															})] }),
															ninMethod === "phone" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																className: "block text-xs font-semibold text-slate-700 mb-1.5",
																children: "Phone Number"
															}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																type: "tel",
																required: true,
																placeholder: "Enter linked phone number",
																value: ninFields.phone || "",
																onChange: (e) => setNinFields({ phone: e.target.value.replace(/[^\d]/g, "") }),
																className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none focus:ring-2 focus:ring-[#0D5C2F]/15"
															})] }),
															ninMethod === "tracking_id" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																className: "block text-xs font-semibold text-slate-700 mb-1.5",
																children: "Tracking ID"
															}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																type: "text",
																required: true,
																placeholder: "Enter Tracking ID",
																value: ninFields.trackingId || "",
																onChange: (e) => setNinFields({ trackingId: e.target.value }),
																className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none focus:ring-2 focus:ring-[#0D5C2F]/15"
															})] }),
															ninMethod === "demographic" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
																/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																	className: "block text-xs font-semibold text-slate-700 mb-1.5",
																	children: "First Name"
																}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																	type: "text",
																	required: true,
																	placeholder: "First name",
																	value: ninFields.firstName || "",
																	onChange: (e) => setNinFields((p) => ({
																		...p,
																		firstName: e.target.value
																	})),
																	className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-[#0D5C2F] focus:outline-none"
																})] }),
																/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																	className: "block text-xs font-semibold text-slate-700 mb-1.5",
																	children: "Last Name"
																}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																	type: "text",
																	required: true,
																	placeholder: "Last name",
																	value: ninFields.lastName || "",
																	onChange: (e) => setNinFields((p) => ({
																		...p,
																		lastName: e.target.value
																	})),
																	className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-[#0D5C2F] focus:outline-none"
																})] }),
																/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																	className: "block text-xs font-semibold text-slate-700 mb-1.5",
																	children: "Gender"
																}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
																	required: true,
																	value: ninFields.gender || "",
																	onChange: (e) => setNinFields((p) => ({
																		...p,
																		gender: e.target.value
																	})),
																	className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-[#0D5C2F] focus:outline-none",
																	children: [
																		/* @__PURE__ */ import_jsx_runtime.jsx("option", {
																			value: "",
																			children: "Select gender"
																		}),
																		/* @__PURE__ */ import_jsx_runtime.jsx("option", {
																			value: "MALE",
																			children: "Male"
																		}),
																		/* @__PURE__ */ import_jsx_runtime.jsx("option", {
																			value: "FEMALE",
																			children: "Female"
																		})
																	]
																})] }),
																/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																	className: "block text-xs font-semibold text-slate-700 mb-1.5",
																	children: "Date of Birth"
																}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																	type: "date",
																	required: true,
																	value: ninFields.dateOfBirth || "",
																	onChange: (e) => setNinFields((p) => ({
																		...p,
																		dateOfBirth: e.target.value
																	})),
																	className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-[#0D5C2F] focus:outline-none"
																})] })
															] }),
															/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																className: "block text-xs font-semibold text-slate-700 mb-1.5",
																children: "Transaction PIN"
															}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																type: "password",
																required: true,
																maxLength: 4,
																inputMode: "numeric",
																placeholder: "Enter 4-digit PIN",
																value: ninPin,
																onChange: (e) => setNinPin(e.target.value.replace(/\D/g, "")),
																className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm tracking-widest focus:border-[#0D5C2F] focus:outline-none focus:ring-2 focus:ring-[#0D5C2F]/15"
															})] })
														]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "space-y-2 pt-1",
														children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
															className: "flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer",
															children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
																type: "checkbox",
																checked: ninConsent,
																onChange: (e) => setNinConsent(e.target.checked),
																className: "mt-1 h-4 w-4 rounded border-slate-300 text-[#0D5C2F] focus:ring-[#0D5C2F]"
															}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
																className: "font-medium",
																children: "I confirm that I have obtained authorization from the data owner."
															})]
														}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
															type: "button",
															onClick: () => setShowConsentModal(true),
															className: "text-xs font-semibold text-[#0D5C2F] underline hover:text-[#083D1F]",
															children: "View full consent text"
														})]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "submit",
														disabled: submittingVerify || wallet.balanceKobo < activeSlipPrice,
														className: "px-6 py-3.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white min-h-[48px]",
														children: submittingVerify ? "Verifying NIN…" : wallet.balanceKobo < activeSlipPrice ? "Insufficient Balance — Fund Wallet" : `Verify NIN (${formatNaira(activeSlipPrice)})`
													}),
													feedback && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
														role: "status",
														className: `rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${feedback.kind === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-900" : feedback.kind === "warning" ? "bg-amber-50 border-amber-200 text-amber-950" : "bg-red-50 border-red-200 text-red-900"}`,
														children: feedback.text
													})
												]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-white border border-slate-200 overflow-hidden",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "font-display text-base font-bold text-[#083D1F]",
												children: "Recent NIN Verifications"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => {
													setHistoryFilter("NIN");
													setTab("history");
												},
												className: "px-3.5 py-1.5 rounded-lg bg-slate-600 hover:bg-slate-700 text-xs font-semibold text-white",
												children: "View All"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "overflow-x-auto",
											children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
												className: "w-full text-left border-collapse text-sm",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
													className: "bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4",
															children: "Slip Type"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4",
															children: "Status"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4 text-right",
															children: "Cost (₦)"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4 text-right",
															children: "Download"
														})
													]
												}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
													className: "divide-y divide-slate-100",
													children: ninRecent.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("tr", { children: /* @__PURE__ */ import_jsx_runtime.jsx("td", {
														colSpan: 4,
														className: "py-8 text-center text-slate-500 text-xs",
														children: "No NIN verifications recorded yet."
													}) }) : ninRecent.map((row) => {
														const expired = isSlipExpired(row.retentionExpiresAt);
														return /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
															className: "hover:bg-[#F3F6F4]",
															children: [
																/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
																	className: "py-3 px-4 font-semibold text-[#083D1F] whitespace-nowrap",
																	children: [formatSlipLabel(row.slipType), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
																		className: "block text-[11px] font-mono font-normal text-slate-500",
																		children: row.maskedIdentifier
																	})]
																}),
																/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																	className: "py-3 px-4",
																	children: /* @__PURE__ */ import_jsx_runtime.jsx(StatusText, { status: row.status })
																}),
																/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																	className: "py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap",
																	children: (row.amountChargedKobo / 100).toFixed(2)
																}),
																/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																	className: "py-3 px-4 text-right whitespace-nowrap",
																	children: row.status === "succeeded" && !expired ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
																		className: "inline-flex items-center gap-1.5",
																		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
																			type: "button",
																			disabled: downloadingSlipRef === row.reference,
																			onClick: () => downloadSlip(row.reference, "slip"),
																			className: "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-white text-xs font-semibold",
																			children: [downloadingSlipRef === row.reference ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3.5 h-3.5" }), "Slip PDF"]
																		}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
																			type: "button",
																			onClick: () => openReceipt(row.reference),
																			className: "px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#0D5C2F] text-xs font-semibold text-[#083D1F]",
																			children: "View"
																		})]
																	}) : row.status === "succeeded" && expired ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
																		className: "inline-flex items-center gap-1 text-xs font-medium text-amber-700",
																		children: [/* @__PURE__ */ import_jsx_runtime.jsx(Clock, { className: "w-3.5 h-3.5" }), " Expired"]
																	}) : /* @__PURE__ */ import_jsx_runtime.jsx("button", {
																		type: "button",
																		onClick: () => openReceipt(row.reference),
																		className: "text-xs font-medium text-slate-600 hover:underline",
																		children: "Details"
																	})
																})
															]
														}, row.reference);
													})
												})]
											})
										})]
									})
								]
							}),
							tab === "nin-validation" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-6",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: handleBack,
									className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), " Back to Dashboard"]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-6",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
											className: "font-display text-2xl font-bold text-[#083D1F]",
											children: "NIN Validation"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "mt-1 text-sm text-slate-600",
											children: "Validate an 11-digit NIN for record status, SIM linkage, vNIN, bank updates, or photo errors."
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-xl bg-blue-50 border border-blue-200 p-4 text-xs text-blue-950 leading-relaxed mb-4",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
												className: "font-semibold",
												children: "Processing time:"
											}), " Validation usually takes 24–48 hours."]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] p-4 flex flex-wrap items-center justify-between gap-3",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-xs font-medium text-[#083D1F]",
												children: "Service Cost"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-xs text-slate-600 mt-0.5",
												children: "Cost depends on the selected validation type."
											})] }), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "font-mono text-2xl font-bold text-[#0D5C2F] tabular-nums",
												children: formatNaira(validationService?.priceKobo || 99900)
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
											onSubmit: handleNinValidationSubmit,
											className: "space-y-5",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "space-y-2.5",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-xs font-semibold text-slate-700",
														children: "Select Validation Type"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
														className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5",
														children: VALIDATION_TYPES.map((vt) => {
															return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
																type: "button",
																onClick: () => setValidationType(vt),
																className: `px-4 py-3 rounded-xl text-left text-xs font-semibold border transition-colors min-h-[44px] ${validationType === vt ? "bg-[#0D5C2F] text-white border-[#0D5C2F]" : "bg-white text-slate-800 border-slate-200 hover:border-[#0D5C2F]"}`,
																children: vt
															}, vt);
														})
													})]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
														className: "block text-xs font-semibold text-slate-700 mb-1.5",
														children: "NIN Number"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "text",
														required: true,
														maxLength: 11,
														inputMode: "numeric",
														placeholder: "Enter 11-digit NIN",
														value: valNin,
														onChange: (e) => setValNin(e.target.value.replace(/\D/g, "")),
														className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
													})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
														className: "block text-xs font-semibold text-slate-700 mb-1.5",
														children: "Transaction PIN"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "password",
														required: true,
														maxLength: 4,
														inputMode: "numeric",
														placeholder: "Enter 4-digit PIN",
														value: valPin,
														onChange: (e) => setValPin(e.target.value.replace(/\D/g, "")),
														className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm tracking-widest focus:border-[#0D5C2F] focus:outline-none"
													})] })]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "space-y-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "checkbox",
															checked: valConsent,
															onChange: (e) => setValConsent(e.target.checked),
															className: "mt-1 h-4 w-4 rounded border-slate-300 text-[#0D5C2F] focus:ring-[#0D5C2F]"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-medium",
															children: "I confirm that I have obtained authorization from the data owner."
														})]
													}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: () => setShowConsentModal(true),
														className: "text-xs font-semibold text-[#0D5C2F] underline",
														children: "View full consent text"
													})]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "submit",
													disabled: submittingVerify || wallet.balanceKobo < (validationService?.priceKobo || 99900),
													className: "px-6 py-3.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white min-h-[48px]",
													children: submittingVerify ? "Submitting Validation…" : wallet.balanceKobo < (validationService?.priceKobo || 99900) ? "Insufficient Balance — Fund Wallet" : `Submit Validation (${formatNaira(validationService?.priceKobo || 99900)})`
												}),
												feedback && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
													role: "status",
													className: `rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${feedback.kind === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-900" : feedback.kind === "warning" ? "bg-amber-50 border-amber-200 text-amber-950" : "bg-red-50 border-red-200 text-red-900"}`,
													children: feedback.text
												})
											]
										})
									]
								})]
							}),
							tab === "nin-personalisation" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-6",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: handleBack,
										className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), " Back to Dashboard"]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-5",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
												className: "font-display text-2xl font-bold text-[#083D1F]",
												children: "Personalization"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "mt-1 text-sm text-slate-600",
												children: [
													"Use this feature to personalize or correct a Tracking ID when your NIN verification result displays “Invalid NIN”. Enter your Tracking ID below. Service Cost:",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-mono font-bold text-[#083D1F] tabular-nums",
														children: formatNaira(personalisationService?.priceKobo || 23e3)
													})
												]
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-xl bg-blue-50 border border-blue-200 p-4 text-xs text-blue-950 leading-relaxed",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
													className: "font-semibold",
													children: "Processing time:"
												}), " Personalization requests are usually processed within 24 hours."]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-2.5 text-xs text-red-900 leading-relaxed",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "w-4 h-4 shrink-0 mt-0.5 text-red-700" }), /* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
													className: "font-semibold",
													children: "No Refund Policy:"
												}), " NIN Personalization requests are non-refundable once submitted, including requests that fail or are rejected. Please confirm your Tracking ID before you submit."] })]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
												onSubmit: handlePersonalizationSubmit,
												className: "space-y-4",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
														children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
															className: "block text-xs font-semibold text-slate-700 mb-1.5",
															children: "Tracking ID"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "text",
															required: true,
															placeholder: "Enter Tracking ID",
															value: persTrackingId,
															onChange: (e) => setPersTrackingId(e.target.value),
															className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
														})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
															className: "block text-xs font-semibold text-slate-700 mb-1.5",
															children: "Transaction PIN"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "password",
															required: true,
															maxLength: 4,
															inputMode: "numeric",
															placeholder: "Enter 4-digit PIN",
															value: persPin,
															onChange: (e) => setPersPin(e.target.value.replace(/\D/g, "")),
															className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm tracking-widest focus:border-[#0D5C2F] focus:outline-none"
														})] })]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "checkbox",
															checked: persNoRefundAck,
															onChange: (e) => setPersNoRefundAck(e.target.checked),
															className: "mt-1 h-4 w-4 rounded border-slate-300 text-[#0D5C2F] focus:ring-[#0D5C2F]"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "I understand that this service is non-refundable, even if the request fails or is rejected." })]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "submit",
														disabled: submittingVerify || wallet.balanceKobo < (personalisationService?.priceKobo || 23e3),
														className: "px-6 py-3.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white min-h-[48px]",
														children: submittingVerify ? "Submitting…" : wallet.balanceKobo < (personalisationService?.priceKobo || 23e3) ? "Insufficient Balance — Fund Wallet" : `Submit (${formatNaira(personalisationService?.priceKobo || 23e3)})`
													}),
													feedback && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
														role: "status",
														className: `rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${feedback.kind === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-900" : feedback.kind === "warning" ? "bg-amber-50 border-amber-200 text-amber-950" : "bg-red-50 border-red-200 text-red-900"}`,
														children: feedback.text
													})
												]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-white border border-slate-200 overflow-hidden",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "px-5 py-4 border-b border-slate-200 flex items-center justify-between",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "font-display text-base font-bold text-[#083D1F]",
												children: "Recent Personalization Requests"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => {
													setHistoryFilter("PERSONALISATION");
													setTab("history");
												},
												className: "text-xs font-semibold text-[#0D5C2F] hover:underline",
												children: "View All"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "overflow-x-auto",
											children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
												className: "w-full text-left border-collapse text-sm",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
													className: "bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4",
															children: "Date & Time"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4",
															children: "Tracking ID"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4",
															children: "Status"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4 text-right",
															children: "Download"
														})
													]
												}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
													className: "divide-y divide-slate-100",
													children: persRecent.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("tr", { children: /* @__PURE__ */ import_jsx_runtime.jsx("td", {
														colSpan: 4,
														className: "py-6 text-center text-xs text-slate-500",
														children: "No personalisation requests submitted yet."
													}) }) : persRecent.map((row) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
														className: "hover:bg-[#F3F6F4]",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4 text-xs text-slate-600 whitespace-nowrap",
																children: formatDateTime(row.createdAt)
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4 font-mono text-xs text-[#083D1F]",
																children: row.maskedIdentifier
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4",
																children: /* @__PURE__ */ import_jsx_runtime.jsx(StatusText, { status: row.status })
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4 text-right whitespace-nowrap",
																children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
																	type: "button",
																	disabled: downloadingSlipRef === row.reference,
																	onClick: () => downloadSlip(row.reference, row.status === "succeeded" ? "slip" : "receipt"),
																	className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D5C2F] text-white text-xs font-semibold disabled:opacity-60",
																	children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3 h-3" }), " PDF"]
																})
															})
														]
													}, row.reference))
												})]
											})
										})]
									})
								]
							}),
							tab === "ipe-clearance" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-6",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: handleBack,
										className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), " Back to Dashboard"]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-5",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
													className: "font-display text-2xl font-bold text-[#083D1F]",
													children: "IPE Clearance"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1 text-sm text-slate-600",
													children: "Submit IPE Clearance using your Tracking ID method. Enter the required details and your transaction PIN."
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-2 text-sm text-slate-700",
													children: [
														"Service Cost:",
														" ",
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-mono font-bold text-[#083D1F] tabular-nums",
															children: formatNaira(ipeService?.priceKobo || 49900)
														})
													]
												})
											] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-2.5 text-xs text-amber-950 leading-relaxed",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "w-4 h-4 shrink-0 mt-0.5 text-amber-700" }), /* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
														className: "font-semibold",
														children: "Important:"
													}),
													" IPE Clearance fees are ",
													/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "non-refundable" }),
													" if the request fails or is rejected. Please confirm your Tracking ID is correct before submitting."
												] })]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
												onSubmit: handleIpeSubmit,
												className: "space-y-4",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
														className: "font-display text-base font-bold text-[#083D1F]",
														children: "Submit IPE Clearance"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
														children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
															className: "block text-xs font-semibold text-slate-700 mb-1.5",
															children: "Tracking ID"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "text",
															required: true,
															placeholder: "Enter Tracking ID",
															value: ipeTrackingId,
															onChange: (e) => setIpeTrackingId(e.target.value),
															className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
														})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
															className: "block text-xs font-semibold text-slate-700 mb-1.5",
															children: "Transaction PIN"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "password",
															required: true,
															maxLength: 4,
															inputMode: "numeric",
															placeholder: "Enter 4-digit PIN",
															value: ipePin,
															onChange: (e) => setIpePin(e.target.value.replace(/\D/g, "")),
															className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm tracking-widest focus:border-[#0D5C2F] focus:outline-none"
														})] })]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "checkbox",
															checked: ipeNoRefundAck,
															onChange: (e) => setIpeNoRefundAck(e.target.checked),
															className: "mt-1 h-4 w-4 rounded border-slate-300 text-[#0D5C2F] focus:ring-[#0D5C2F]"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "I understand that IPE Clearance fees are non-refundable if this request fails." })]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "submit",
														disabled: submittingVerify || wallet.balanceKobo < (ipeService?.priceKobo || 49900),
														className: "px-6 py-3.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white min-h-[48px]",
														children: submittingVerify ? "Submitting…" : wallet.balanceKobo < (ipeService?.priceKobo || 49900) ? "Insufficient Balance — Fund Wallet" : `Submit (${formatNaira(ipeService?.priceKobo || 49900)})`
													}),
													feedback && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
														role: "status",
														className: `rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${feedback.kind === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-900" : feedback.kind === "warning" ? "bg-amber-50 border-amber-200 text-amber-950" : "bg-red-50 border-red-200 text-red-900"}`,
														children: feedback.text
													})
												]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-white border border-slate-200 overflow-hidden",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "px-5 py-4 border-b border-slate-200 flex items-center justify-between",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
												className: "font-display text-base font-bold text-[#083D1F]",
												children: "Recent IPE Clearance Requests"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => {
													setHistoryFilter("IPE");
													setTab("history");
												},
												className: "text-xs font-semibold text-[#0D5C2F] hover:underline",
												children: "View All"
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "overflow-x-auto",
											children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
												className: "w-full text-left border-collapse text-sm",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
													className: "bg-slate-50 border-b border-slate-200 text-xs font-semibold text-[#083D1F]",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4",
															children: "Date & Time"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4",
															children: "Tracking ID"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4",
															children: "Status"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4 text-right",
															children: "Download"
														})
													]
												}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
													className: "divide-y divide-slate-100",
													children: ipeRecent.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("tr", { children: /* @__PURE__ */ import_jsx_runtime.jsx("td", {
														colSpan: 4,
														className: "py-6 text-center text-xs text-slate-500",
														children: "No IPE Clearance requests submitted yet."
													}) }) : ipeRecent.map((row) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
														className: "hover:bg-[#F3F6F4]",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4 text-xs text-slate-600 whitespace-nowrap",
																children: formatDateTime(row.createdAt)
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4 font-mono text-xs text-[#083D1F]",
																children: row.maskedIdentifier
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4",
																children: /* @__PURE__ */ import_jsx_runtime.jsx(StatusText, { status: row.status })
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4 text-right whitespace-nowrap",
																children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
																	type: "button",
																	disabled: downloadingSlipRef === row.reference,
																	onClick: () => downloadSlip(row.reference, row.status === "succeeded" ? "slip" : "receipt"),
																	className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D5C2F] text-white text-xs font-semibold disabled:opacity-60",
																	children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3 h-3" }), " PDF"]
																})
															})
														]
													}, row.reference))
												})]
											})
										})]
									})
								]
							}),
							tab === "verify" && selectedService && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-6",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: handleBack,
									className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), " Back to Dashboard"]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
									onSubmit: handleGenericSubmit,
									className: "rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-5 max-w-2xl",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "pb-4 border-b border-slate-200 flex items-start justify-between gap-4",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "text-xs font-medium text-slate-500",
													children: [selectedService.category, " Service"]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
													className: "mt-0.5 font-display text-2xl font-bold text-[#083D1F]",
													children: selectedService.name
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1 text-xs text-slate-600",
													children: selectedService.description
												})
											] }), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "font-mono text-xl font-bold text-[#0D5C2F] tabular-nums whitespace-nowrap",
												children: formatNaira(selectedService.priceKobo)
											})]
										}),
										selectedService.code === "bvn_verify" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "space-y-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-xs font-semibold text-slate-700",
												children: "BVN Slip Type"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
												children: [{
													id: "standard",
													label: "Standard Slip",
													note: "Clean standard BVN report layout."
												}, {
													id: "premium",
													label: "Premium Slip",
													note: "Enhanced layout with QR-style verification area."
												}].map((slip) => {
													const active = bvnSlip === slip.id;
													return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
														type: "button",
														"aria-pressed": active,
														onClick: () => setBvnSlip(slip.id),
														className: `rounded-xl border p-3 text-left transition-all space-y-2 ${active ? "border-[#0D5C2F] bg-[#EEF6F1] ring-2 ring-[#0D5C2F]/20" : "border-slate-200 bg-white hover:border-[#0D5C2F]/50"}`,
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsx(SlipPreview, { kind: slip.id === "standard" ? "bvn-standard" : "bvn-premium" }),
															/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
																className: "flex items-center justify-between gap-2",
																children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
																	className: "text-sm font-bold text-[#083D1F]",
																	children: slip.label
																}), active && /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 text-[#0D5C2F]" })]
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("p", {
																className: "text-[11px] text-slate-600",
																children: slip.note
															})
														]
													}, slip.id);
												})
											})]
										}),
										selectedService.inputFieldsJson.map((field) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: "block text-xs font-semibold text-slate-700 mb-1.5",
												children: [
													field.label,
													" ",
													field.required && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "text-red-600",
														children: "*"
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: field.type || "text",
												required: field.required,
												placeholder: field.placeholder,
												value: formFields[field.name] || "",
												onChange: (e) => setFormFields((prev) => ({
													...prev,
													[field.name]: e.target.value
												})),
												className: `w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-[#0D5C2F] focus:outline-none ${field.sensitive ? "font-mono tracking-wide" : ""}`
											}),
											field.helpText && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-1 text-xs text-slate-500",
												children: field.helpText
											})
										] }, field.name)),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-xs font-semibold text-slate-700 mb-1.5",
											children: "Transaction PIN"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											maxLength: 4,
											inputMode: "numeric",
											placeholder: "Enter 4-digit PIN",
											value: genericPin,
											onChange: (e) => setGenericPin(e.target.value.replace(/\D/g, "")),
											className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm tracking-widest focus:border-[#0D5C2F] focus:outline-none"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "space-y-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
												className: "flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "checkbox",
													checked: genericConsent,
													onChange: (e) => setGenericConsent(e.target.checked),
													className: "mt-1 h-4 w-4 rounded border-slate-300 text-[#0D5C2F] focus:ring-[#0D5C2F]"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-medium",
													children: "I confirm that I have obtained authorization from the data owner."
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => setShowConsentModal(true),
												className: "text-xs font-semibold text-[#0D5C2F] underline",
												children: "View full consent text"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "submit",
											disabled: submittingVerify || wallet.balanceKobo < selectedService.priceKobo,
											className: "px-6 py-3.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white min-h-[48px]",
											children: submittingVerify ? "Submitting…" : wallet.balanceKobo < selectedService.priceKobo ? "Insufficient Balance — Fund Wallet" : `Submit (${formatNaira(selectedService.priceKobo)})`
										}),
										feedback && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											role: "status",
											className: `rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${feedback.kind === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-900" : feedback.kind === "warning" ? "bg-amber-50 border-amber-200 text-amber-950" : "bg-red-50 border-red-200 text-red-900"}`,
											children: feedback.text
										})
									]
								})]
							}),
							tab === "history" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-4",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: handleBack,
										className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), " Back"]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl",
											children: [
												{
													id: "ALL",
													label: "All History"
												},
												{
													id: "PENDING",
													label: "Pending"
												},
												{
													id: "SUCCEEDED",
													label: "Succeeded"
												},
												{
													id: "FAILED",
													label: "Failed"
												},
												{
													id: "SLIPS",
													label: "Completed Slips"
												},
												{
													id: "NIN",
													label: "NIN & Slips"
												},
												{
													id: "BVN",
													label: "BVN"
												},
												{
													id: "CAC",
													label: "CAC"
												},
												{
													id: "IPE",
													label: "IPE Clearance"
												},
												{
													id: "PERSONALISATION",
													label: "Personalization"
												}
											].map((f) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => setHistoryFilter(f.id),
												className: `px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${historyFilter === f.id ? "bg-white text-[#083D1F] shadow-sm" : "text-slate-600 hover:text-[#083D1F]"}`,
												children: f.label
											}, f.id))
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: loadHistory,
											className: "text-xs font-semibold text-[#0D5C2F] hover:underline",
											children: "Refresh"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "rounded-2xl bg-white border border-slate-200 overflow-hidden",
										children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "overflow-x-auto",
											children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
												className: "w-full text-left border-collapse text-sm",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
													className: "border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4",
															children: "Reference / Date"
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
															children: "Status"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4 text-right",
															children: "Cost (₦)"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-3 px-4 text-right",
															children: "Action"
														})
													]
												}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
													className: "divide-y divide-slate-100",
													children: filteredHistory.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("tr", { children: /* @__PURE__ */ import_jsx_runtime.jsx("td", {
														colSpan: 6,
														className: "py-8 px-4 text-center text-slate-500 text-xs",
														children: "No records found for this filter."
													}) }) : filteredHistory.map((row) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
														className: "hover:bg-[#F3F6F4]",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
																className: "py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap",
																children: [row.reference, /* @__PURE__ */ import_jsx_runtime.jsx("span", {
																	className: "block text-[11px] font-sans text-slate-500",
																	children: formatDateTime(row.createdAt)
																})]
															}),
															/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
																className: "py-3 px-4 font-semibold text-[#083D1F] whitespace-nowrap",
																children: [row.serviceName, row.slipType && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
																	className: "block text-[11px] font-normal text-slate-500",
																	children: formatSlipLabel(row.slipType)
																})]
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap",
																children: row.maskedIdentifier
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4",
																children: /* @__PURE__ */ import_jsx_runtime.jsx(StatusText, { status: row.status })
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap",
																children: (row.amountChargedKobo / 100).toFixed(2)
															}),
															/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
																className: "py-3 px-4 text-right whitespace-nowrap space-x-2",
																children: [
																	(row.status === "needs_reconciliation" || row.status === "processing") && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
																		type: "button",
																		onClick: () => handleReconcile(row.reference),
																		className: "text-xs font-semibold text-amber-700 hover:underline",
																		children: "Check Status"
																	}),
																	row.status === "succeeded" && !isSlipExpired(row.retentionExpiresAt) ? /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
																		type: "button",
																		disabled: downloadingSlipRef === row.reference,
																		onClick: () => downloadSlip(row.reference, "slip"),
																		className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] text-white text-xs font-semibold disabled:opacity-60",
																		children: [downloadingSlipRef === row.reference ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-3 h-3 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3 h-3" }), "PDF Slip"]
																	}) : /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
																		type: "button",
																		disabled: downloadingSlipRef === row.reference,
																		onClick: () => downloadSlip(row.reference, "receipt"),
																		className: "inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#083D1F]",
																		children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3 h-3" }), "Receipt"]
																	}),
																	/* @__PURE__ */ import_jsx_runtime.jsx("button", {
																		type: "button",
																		onClick: () => openReceipt(row.reference),
																		className: "text-xs font-semibold text-[#0D5C2F] hover:underline",
																		children: "View"
																	})
																]
															})
														]
													}, row.reference))
												})]
											})
										})
									})
								]
							}),
							tab === "wallet" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-6",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: handleBack,
										className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), " Back"]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-1 md:grid-cols-3 gap-4",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-2xl bg-[#0D5C2F] text-white p-5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs text-emerald-100",
													children: "Available Balance"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-2 font-mono text-2xl font-bold tabular-nums",
													children: formatNaira(wallet.balanceKobo)
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-2xl bg-white border border-slate-200 p-5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs text-slate-500",
													children: "Total Funded"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-2 font-mono text-2xl font-bold text-[#0D5C2F] tabular-nums",
													children: formatNaira(wallet.totalFundedKobo)
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-2xl bg-white border border-slate-200 p-5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-xs text-slate-500",
													children: "Total Verification Spend"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-2 font-mono text-2xl font-bold text-[#083D1F] tabular-nums",
													children: formatNaira(wallet.totalSpentKobo)
												})]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-white border border-slate-200 p-6 space-y-4",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
												className: "font-display text-lg font-bold text-[#083D1F]",
												children: "Dedicated Bank Transfer Account"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "mt-1 text-xs text-slate-600",
												children: "Request a personal bank account for wallet deposits. Transfer directly from any bank; SmartVarfy credits your wallet only after Paystack confirms the transfer."
											})] }),
											dedicatedAccount?.status === "active" && dedicatedAccount.accountNumber ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] p-4 space-y-2",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-xs font-semibold text-[#083D1F]",
														children: "Your dedicated transfer account"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
														className: "text-xs text-slate-600",
														children: [
															dedicatedAccount.bankName || "Bank",
															" · ",
															dedicatedAccount.accountName || "Account name"
														]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "font-mono text-2xl font-bold tracking-wide text-[#083D1F]",
														children: dedicatedAccount.accountNumber
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-[11px] text-slate-600",
														children: "Use this account number when making a bank transfer. Wallet credit is automatic after successful confirmation."
													})
												]
											}) : dedicatedAccount?.status === "pending" ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900",
												children: "Your account assignment is pending Paystack confirmation. Refresh this wallet later; do not submit another request."
											}) : /* @__PURE__ */ import_jsx_runtime.jsx(import_jsx_runtime.Fragment, { children: gatewayMode !== "live_configured" ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900",
												children: "Dedicated accounts require an enabled live Paystack account. Sandbox mode cannot issue real bank account numbers."
											}) : /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
												onSubmit: handleRequestDedicatedAccount,
												className: "space-y-3",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
														className: "block text-xs font-semibold text-slate-700 mb-1.5",
														children: "Receiving bank for your dedicated account"
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
														required: true,
														value: dvaBankSlug,
														onChange: (e) => setDvaBankSlug(e.target.value),
														className: "w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: "",
															children: "Select available bank"
														}), dvaProviders.map((provider) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
															value: provider.slug,
															children: provider.name
														}, provider.slug))]
													})] }),
													/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																className: "block text-xs font-semibold text-slate-700 mb-1.5",
																children: "BVN"
															}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																required: true,
																inputMode: "numeric",
																maxLength: 11,
																value: dvaBvn,
																onChange: (e) => setDvaBvn(e.target.value.replace(/\D/g, "").slice(0, 11)),
																placeholder: "11-digit BVN",
																className: "w-full rounded-xl border border-slate-300 px-3 py-3 font-mono text-sm"
															})] }),
															/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																className: "block text-xs font-semibold text-slate-700 mb-1.5",
																children: "Linked bank account number"
															}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																required: true,
																inputMode: "numeric",
																maxLength: 10,
																value: dvaLinkedAccount,
																onChange: (e) => setDvaLinkedAccount(e.target.value.replace(/\D/g, "").slice(0, 10)),
																placeholder: "10-digit account",
																className: "w-full rounded-xl border border-slate-300 px-3 py-3 font-mono text-sm"
															})] }),
															/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																className: "block text-xs font-semibold text-slate-700 mb-1.5",
																children: "Bank code"
															}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
																required: true,
																inputMode: "numeric",
																maxLength: 10,
																value: dvaBankCode,
																onChange: (e) => setDvaBankCode(e.target.value.replace(/\D/g, "").slice(0, 10)),
																placeholder: "Linked bank code",
																className: "w-full rounded-xl border border-slate-300 px-3 py-3 font-mono text-sm"
															})] })
														]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
														className: "flex items-start gap-2 text-xs text-slate-700",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
															type: "checkbox",
															checked: dvaConsent,
															onChange: (e) => setDvaConsent(e.target.checked),
															className: "mt-0.5"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "I authorize SmartVarfy to send these details securely to Paystack for identity validation and dedicated-account assignment. SmartVarfy will not store my BVN or linked bank-account number." })]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "submit",
														disabled: dvaLoading || !dvaBankSlug,
														className: "px-5 py-3 rounded-xl bg-[#0D5C2F] text-white text-sm font-semibold disabled:opacity-60",
														children: dvaLoading ? "Submitting securely…" : "Request My Bank Account"
													})
												]
											}) }),
											dedicatedAccount?.status === "failed" && dedicatedAccount.failureReason && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-xs text-red-700",
												children: dedicatedAccount.failureReason
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-white border border-slate-200 p-6",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-start justify-between gap-4",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
													className: "font-display text-lg font-bold text-[#083D1F]",
													children: "Fund Wallet with Paystack"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-1 text-xs text-slate-600",
													children: [
														"Payments are processed exclusively via Paystack ·",
														" ",
														gatewayKeyNeedsResave ? "Paystack Secret Key needs re-saving after server restart." : gatewayMode === "sandbox_test" ? "Sandbox mode active until a Paystack Secret Key is saved." : "Live Paystack checkout and automatic server verification active."
													]
												})] }), /* @__PURE__ */ import_jsx_runtime.jsx(CreditCard, { className: "w-5 h-5 text-[#0D5C2F]" })]
											}),
											gatewayKeyNeedsResave && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "mt-4 rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-900",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "font-bold",
													children: "Paystack Key Needs Re-Saving to Credit Pending Deposits"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "mt-1",
													children: [
														"Because ",
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-mono font-semibold",
															children: "ENCRYPTION_KEY"
														}),
														" is not set in ",
														/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Settings → Secrets" }),
														", the saved Paystack Secret Key could not be read after the server restarted. Add ",
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-mono font-semibold",
															children: "ENCRYPTION_KEY"
														}),
														" and ",
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-mono font-semibold",
															children: "PAYSTACK_SECRET_KEY"
														}),
														" in ",
														/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Settings → Secrets" }),
														" (or re-save the key in Admin Console → API Management), then click ",
														/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Verify & Credit" }),
														" on your pending deposit below."
													]
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
												onSubmit: handleInitFunding,
												className: "mt-5 flex flex-col sm:flex-row gap-3",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "number",
													min: 500,
													max: 5e6,
													step: 100,
													required: true,
													value: depositAmount,
													onChange: (e) => setDepositAmount(e.target.value),
													placeholder: "Amount in NGN (min 500)",
													className: "flex-1 rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "submit",
													disabled: fundingLoading,
													className: "px-6 py-3 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white whitespace-nowrap min-h-[48px]",
													children: fundingLoading ? "Initializing…" : gatewayMode === "live_configured" ? "Pay with Paystack" : "Initialize Sandbox Deposit"
												})]
											}),
											pendingPaymentRef && (gatewayMode === "live_configured" || gatewayKeyNeedsResave) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "mt-4 rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "text-xs text-[#083D1F]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
														className: "font-semibold",
														children: ["Paystack Deposit Pending: ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-mono",
															children: pendingPaymentRef
														})]
													}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "mt-0.5 text-slate-700",
														children: "After completing payment on Paystack, click Verify & Credit to drop it into your wallet immediately."
													})]
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex flex-wrap gap-2 shrink-0",
													children: [paystackCheckoutUrl && /* @__PURE__ */ import_jsx_runtime.jsx("a", {
														href: paystackCheckoutUrl,
														target: "_blank",
														rel: "noopener noreferrer",
														className: "inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0D5C2F] text-white text-xs font-semibold",
														children: "Open Paystack Checkout"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "button",
														onClick: () => handleVerifyPaystack(pendingPaymentRef),
														disabled: fundingLoading,
														className: "px-4 py-2 rounded-lg bg-[#083D1F] text-white text-xs font-semibold",
														children: "Verify Payment"
													})]
												})]
											}),
											pendingPaymentRef && gatewayMode === "sandbox_test" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "mt-4 rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "text-xs text-amber-900",
													children: ["Pending Sandbox Deposit: ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-mono font-semibold",
														children: pendingPaymentRef
													})]
												}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => handleConfirmSandboxPayment(pendingPaymentRef),
													disabled: fundingLoading,
													className: "px-4 py-2 rounded-lg bg-[#0D5C2F] text-white text-xs font-semibold whitespace-nowrap",
													children: "Confirm Sandbox Deposit"
												})]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-1 lg:grid-cols-2 gap-6",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-2xl bg-white border border-slate-200 overflow-hidden",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "px-5 py-4 border-b border-slate-200",
												children: /* @__PURE__ */ import_jsx_runtime.jsx("h3", {
													className: "font-display text-sm font-bold text-[#083D1F]",
													children: "Wallet Ledger"
												})
											}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "overflow-x-auto",
												children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
													className: "w-full text-left border-collapse text-xs",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
														className: "border-b border-slate-200 bg-slate-50 text-slate-600",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-2.5 px-4",
															children: "Reference / Description"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("th", {
															className: "py-2.5 px-4 text-right",
															children: "Amount"
														})]
													}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
														className: "divide-y divide-slate-100",
														children: walletTx.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("tr", { children: /* @__PURE__ */ import_jsx_runtime.jsx("td", {
															colSpan: 2,
															className: "py-6 px-4 text-center text-slate-500",
															children: "No ledger entries yet."
														}) }) : walletTx.map((tx) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
															className: "py-3 px-4",
															children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
																className: "font-semibold text-[#083D1F]",
																children: tx.description
															}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
																className: "font-mono text-[11px] text-slate-500",
																children: [
																	tx.reference,
																	" · ",
																	formatDateTime(tx.createdAt)
																]
															})]
														}), /* @__PURE__ */ import_jsx_runtime.jsxs("td", {
															className: `py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${tx.type === "debit" ? "text-slate-900" : "text-[#0D5C2F]"}`,
															children: [tx.type === "debit" ? "−" : "+", formatNaira(tx.amountKobo)]
														})] }, tx.reference))
													})]
												})
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-2xl bg-white border border-slate-200 overflow-hidden",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
													className: "font-display text-sm font-bold text-[#083D1F]",
													children: "Funding History"
												}), payments.some((p) => p.status === "pending" && p.gateway === "paystack") && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													disabled: fundingLoading,
													onClick: () => handleReconcilePendingPaystack(false),
													className: "text-xs font-semibold text-[#0D5C2F] hover:underline disabled:opacity-60",
													children: "Check Pending Deposits"
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "overflow-x-auto",
												children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
													className: "w-full text-left border-collapse text-xs",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
														className: "border-b border-slate-200 bg-slate-50 text-slate-600",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsx("th", {
																className: "py-2.5 px-4",
																children: "Reference"
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("th", {
																className: "py-2.5 px-4",
																children: "Status"
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("th", {
																className: "py-2.5 px-4 text-right",
																children: "Amount"
															})
														]
													}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
														className: "divide-y divide-slate-100",
														children: payments.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("tr", { children: /* @__PURE__ */ import_jsx_runtime.jsx("td", {
															colSpan: 3,
															className: "py-6 px-4 text-center text-slate-500",
															children: "No deposits initialized yet."
														}) }) : payments.map((pay) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
															/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
																className: "py-3 px-4",
																children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
																	className: "font-mono text-[#083D1F]",
																	children: pay.reference
																}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
																	className: "text-[11px] text-slate-500 capitalize",
																	children: pay.gateway
																})]
															}),
															/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
																className: "py-3 px-4",
																children: [/* @__PURE__ */ import_jsx_runtime.jsx(StatusText, { status: pay.status }), pay.status === "pending" && pay.gateway === "paystack" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
																	type: "button",
																	disabled: fundingLoading,
																	onClick: () => handleVerifyPaystack(pay.reference),
																	className: "block mt-1 px-2.5 py-1 rounded-md bg-[#0D5C2F] text-white text-[11px] font-semibold hover:bg-[#0A4B26] disabled:opacity-60",
																	children: "Verify & Credit"
																})]
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("td", {
																className: "py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap",
																children: formatNaira(pay.amountKobo)
															})
														] }, pay.reference))
													})]
												})
											})]
										})]
									})
								]
							}),
							tab === "account" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: handleBack,
									className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), " Back"]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-1 lg:grid-cols-2 gap-6",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
											onSubmit: handleSavePin,
											className: "rounded-2xl bg-white border border-slate-200 p-6 space-y-4",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center justify-between gap-3",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
														className: "font-display text-base font-bold text-[#083D1F]",
														children: user.hasTransactionPin ? "Change Transaction PIN" : "Create 4-Digit Transaction PIN"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-xs text-slate-600 mt-0.5",
														children: "Required for every NIN, BVN, Validation, Personalization, and IPE Clearance request. Stored securely using scrypt hashing."
													})] }), /* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "w-5 h-5 text-[#0D5C2F] shrink-0" })]
												}),
												user.hasTransactionPin && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-semibold text-slate-700 mb-1",
													children: "Current 4-Digit PIN (or use password below)"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "password",
													maxLength: 4,
													inputMode: "numeric",
													placeholder: "Current PIN",
													value: pinForm.currentPin,
													onChange: (e) => setPinForm((p) => ({
														...p,
														currentPin: e.target.value.replace(/\D/g, "")
													})),
													className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm tracking-widest"
												})] }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-semibold text-slate-700 mb-1",
													children: user.hasTransactionPin ? "Account Password (if you forgot current PIN)" : "Confirm Account Password"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "password",
													required: !user.hasTransactionPin,
													placeholder: "Enter your account password",
													value: pinForm.currentPassword,
													onChange: (e) => setPinForm((p) => ({
														...p,
														currentPassword: e.target.value
													})),
													className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
												})] }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "grid grid-cols-2 gap-3",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
														className: "block text-xs font-semibold text-slate-700 mb-1",
														children: "New 4-Digit PIN"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "password",
														required: true,
														maxLength: 4,
														inputMode: "numeric",
														placeholder: "••••",
														value: pinForm.newPin,
														onChange: (e) => setPinForm((p) => ({
															...p,
															newPin: e.target.value.replace(/\D/g, "")
														})),
														className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm tracking-widest"
													})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
														className: "block text-xs font-semibold text-slate-700 mb-1",
														children: "Confirm PIN"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "password",
														required: true,
														maxLength: 4,
														inputMode: "numeric",
														placeholder: "••••",
														value: pinForm.confirmPin,
														onChange: (e) => setPinForm((p) => ({
															...p,
															confirmPin: e.target.value.replace(/\D/g, "")
														})),
														className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm tracking-widest"
													})] })]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "submit",
													className: "px-5 py-2.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] text-white text-xs font-semibold min-h-[42px]",
													children: user.hasTransactionPin ? "Update Transaction PIN" : "Save Transaction PIN"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
											onSubmit: handleSaveProfile,
											className: "rounded-2xl bg-white border border-slate-200 p-6 space-y-4",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
													className: "font-display text-base font-bold text-[#083D1F]",
													children: "My Profile"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex items-center gap-4",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
														className: "h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-emerald-100 bg-emerald-50 flex items-center justify-center",
														children: profileForm.profilePictureDataUrl ? /* @__PURE__ */ import_jsx_runtime.jsx("img", {
															src: profileForm.profilePictureDataUrl,
															alt: "Profile picture preview",
															className: "h-full w-full object-cover"
														}) : /* @__PURE__ */ import_jsx_runtime.jsx(User, { className: "h-8 w-8 text-[#0D5C2F]" })
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "min-w-0 flex-1 space-y-2",
														children: [
															/* @__PURE__ */ import_jsx_runtime.jsx("label", {
																className: "block text-xs font-semibold text-slate-700",
																children: "Profile Picture"
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("input", {
																type: "file",
																accept: "image/jpeg,image/png,image/webp",
																onChange: (e) => {
																	const file = e.target.files?.[0];
																	if (!file) return;
																	if (![
																		"image/jpeg",
																		"image/png",
																		"image/webp"
																	].includes(file.type) || file.size > 512e3) {
																		setFeedback({
																			kind: "error",
																			text: "Choose a JPG, PNG, or WebP image under 500 KB."
																		});
																		e.target.value = "";
																		return;
																	}
																	const reader = new FileReader();
																	reader.onload = () => {
																		if (typeof reader.result === "string") setProfileForm((p) => ({
																			...p,
																			profilePictureDataUrl: reader.result
																		}));
																	};
																	reader.onerror = () => setFeedback({
																		kind: "error",
																		text: "Could not read this image. Please try another file."
																	});
																	reader.readAsDataURL(file);
																},
																className: "block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#0D5C2F]"
															}),
															/* @__PURE__ */ import_jsx_runtime.jsx("p", {
																className: "text-[11px] text-slate-500",
																children: "JPG, PNG, or WebP · Maximum 500 KB"
															}),
															profileForm.profilePictureDataUrl && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
																type: "button",
																onClick: () => setProfileForm((p) => ({
																	...p,
																	profilePictureDataUrl: ""
																})),
																className: "text-xs font-semibold text-red-700 hover:underline",
																children: "Remove picture"
															})
														]
													})]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-semibold text-slate-700 mb-1",
													children: "Full Name"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "text",
													required: true,
													value: profileForm.fullName,
													onChange: (e) => setProfileForm((p) => ({
														...p,
														fullName: e.target.value
													})),
													className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
												})] }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-semibold text-slate-700 mb-1",
													children: "Phone Number"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "tel",
													value: profileForm.phone,
													onChange: (e) => setProfileForm((p) => ({
														...p,
														phone: e.target.value
													})),
													className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
												})] }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-xs font-semibold text-slate-700 mb-1",
													children: "Business Name"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "text",
													value: profileForm.companyName,
													onChange: (e) => setProfileForm((p) => ({
														...p,
														companyName: e.target.value
													})),
													className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
												})] }),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "submit",
													className: "px-5 py-2.5 rounded-xl bg-[#083D1F] text-white text-xs font-semibold min-h-[42px]",
													children: "Save Profile"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-2xl bg-white border border-slate-200 p-6 space-y-3",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center justify-between",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
													className: "font-display text-base font-bold text-[#083D1F]",
													children: "Email Verification"
												}), user.emailVerified ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "inline-flex items-center gap-1 text-xs font-semibold text-[#0D5C2F]",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "w-3.5 h-3.5" }), " Verified"]
												}) : /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-xs font-semibold text-amber-700",
													children: "Pending"
												})]
											}), !user.emailVerified && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: handleRequestOtp,
													className: "text-xs font-semibold text-[#0D5C2F] hover:underline",
													children: "Send verification code & link"
												}),
												(previewOtp || previewVerifyUrl) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 space-y-1.5",
													children: [previewOtp && /* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: ["Preview code (SMTP not configured): ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "font-mono font-semibold",
														children: previewOtp
													})] }), previewVerifyUrl && /* @__PURE__ */ import_jsx_runtime.jsx("p", { children: /* @__PURE__ */ import_jsx_runtime.jsx("a", {
														href: previewVerifyUrl,
														target: "_blank",
														rel: "noopener noreferrer",
														className: "font-semibold text-[#0D5C2F] underline",
														children: "Click here to verify email directly"
													}) })]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
													onSubmit: handleVerifyOtp,
													className: "flex gap-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
														type: "text",
														maxLength: 6,
														required: true,
														value: otpInput,
														onChange: (e) => setOtpInput(e.target.value),
														placeholder: "6-digit code",
														className: "flex-1 rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
														type: "submit",
														className: "px-4 py-2 rounded-xl bg-[#0D5C2F] text-white text-xs font-semibold",
														children: "Verify"
													})]
												})
											] })]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
											onSubmit: handleChangePassword,
											className: "rounded-2xl bg-white border border-slate-200 p-6 space-y-3",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
													className: "font-display text-base font-bold text-[#083D1F]",
													children: "Change Password"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "password",
													required: true,
													placeholder: "Current password",
													value: pwForm.currentPassword,
													onChange: (e) => setPwForm((p) => ({
														...p,
														currentPassword: e.target.value
													})),
													className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "password",
													required: true,
													minLength: 8,
													placeholder: "New password (min 8 chars)",
													value: pwForm.newPassword,
													onChange: (e) => setPwForm((p) => ({
														...p,
														newPassword: e.target.value
													})),
													className: "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "submit",
													className: "px-5 py-2.5 rounded-xl bg-[#083D1F] text-white text-xs font-semibold min-h-[42px]",
													children: "Update Password"
												})
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "lg:col-span-2 rounded-2xl bg-white border border-slate-200 overflow-hidden",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "px-5 py-4 border-b border-slate-200 flex items-center justify-between",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
													className: "font-display text-sm font-bold text-[#083D1F]",
													children: [
														"Notifications (",
														unreadCount,
														" unread)"
													]
												}), unreadCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: handleMarkNotificationsRead,
													className: "text-xs font-semibold text-[#0D5C2F] hover:underline",
													children: "Mark all read"
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "divide-y divide-slate-100",
												children: bellNotifications.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "p-6 text-sm text-slate-500",
													children: "No deposit notifications or admin messages yet."
												}) : bellNotifications.map((n) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: `px-5 py-3.5 ${n.isRead ? "bg-white" : "bg-[#EEF6F1]/60"}`,
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "flex items-start justify-between gap-4",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
															className: "text-sm font-semibold text-[#083D1F]",
															children: n.title
														}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "text-xs text-slate-500 whitespace-nowrap",
															children: formatDateTime(n.createdAt)
														})]
													}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "mt-0.5 text-xs text-slate-600",
														children: n.message
													})]
												}, n.id))
											})]
										})
									]
								})]
							}),
							tab === "developer-api" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-4",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: handleBack,
									className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), " Back"]
								}), /* @__PURE__ */ import_jsx_runtime.jsx(DeveloperApiPanel, {})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("nav", {
						className: "lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 grid grid-cols-5 h-16",
						children: [
							{
								id: "overview",
								label: "Home",
								icon: /* @__PURE__ */ import_jsx_runtime.jsx(LayoutDashboard, { className: "w-5 h-5" })
							},
							{
								id: "megadata4u",
								label: "VTU",
								icon: /* @__PURE__ */ import_jsx_runtime.jsx(Smartphone, { className: "w-5 h-5" })
							},
							{
								id: "nin-verify",
								label: "Verify",
								icon: /* @__PURE__ */ import_jsx_runtime.jsx(IdCard, { className: "w-5 h-5" })
							},
							{
								id: "wallet",
								label: "Wallet",
								icon: /* @__PURE__ */ import_jsx_runtime.jsx(Wallet, { className: "w-5 h-5" })
							},
							{
								id: "account",
								label: "Account",
								icon: /* @__PURE__ */ import_jsx_runtime.jsx(User, { className: "w-5 h-5" })
							}
						].map((item) => {
							const active = tab === item.id;
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setTab(item.id),
								className: `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? "text-[#0D5C2F]" : "text-slate-500"}`,
								children: [item.icon, /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: item.label })]
							}, item.id);
						})
					})
				]
			}),
			activeReceipt && /* @__PURE__ */ import_jsx_runtime.jsx(ReceiptModal, {
				receipt: activeReceipt,
				onClose: () => setActiveReceipt(null)
			}),
			showConsentModal && /* @__PURE__ */ import_jsx_runtime.jsx(ConsentNoticeModal, { onClose: () => setShowConsentModal(false) })
		]
	});
};
var ServiceTile = ({ icon, imageSrc, imageAlt, imageVariant = "icon", label, sub, onClick }) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
	type: "button",
	onClick,
	className: "group rounded-xl bg-[#F3F6F4] hover:bg-[#EEF6F1] border border-slate-200 hover:border-[#0D5C2F] p-2.5 sm:p-3 flex flex-col items-center justify-center text-center gap-1.5 transition-colors min-h-[100px] sm:min-h-[108px]",
	children: [
		imageSrc ? /* @__PURE__ */ import_jsx_runtime.jsx("span", {
			className: `bg-white border border-slate-200 group-hover:border-[#0D5C2F] flex items-center justify-center overflow-hidden shadow-xs transition-colors ${imageVariant === "card" ? "w-16 h-11 sm:w-[72px] sm:h-12 rounded-lg p-0.5" : "w-11 h-11 sm:w-12 sm:h-12 rounded-xl p-1"}`,
			children: /* @__PURE__ */ import_jsx_runtime.jsx("img", {
				src: imageSrc,
				alt: imageAlt || label,
				className: "w-full h-full object-contain",
				loading: "lazy"
			})
		}) : /* @__PURE__ */ import_jsx_runtime.jsx("span", {
			className: "w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white border border-slate-200 group-hover:border-[#0D5C2F] flex items-center justify-center text-[#0D5C2F] transition-colors",
			children: icon
		}),
		/* @__PURE__ */ import_jsx_runtime.jsx("span", {
			className: "font-display text-[11px] sm:text-xs font-semibold text-[#083D1F] leading-tight line-clamp-2",
			children: label
		}),
		sub && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
			className: "text-[10px] text-slate-500 font-medium leading-tight line-clamp-1",
			children: sub
		})
	]
});
export { CustomerPortal };
