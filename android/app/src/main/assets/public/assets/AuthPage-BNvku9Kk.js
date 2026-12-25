import { r as __toESM } from "./rolldown-runtime-nwr4M8im.js";
import { l as require_react } from "./charts-vendor-m2t8yCsf.js";
import { G as EyeOff, P as KeyRound, W as Eye, _ as ShieldCheck, ut as ArrowLeft } from "./icons-vendor-CyiyARPW.js";
import { c as setAuthToken, l as showToast, n as apiRequest, t as BrandMark } from "./index-3xTrnPzv.js";
import { t as require_jsx_runtime } from "./react-vendor-BiK9FxCO.js";
// src/pages/AuthPage.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var AuthPage = ({ initialMode, canClaimInitialAdmin, requiresSetupPasscode, onSuccess, onBackHome, registerBackHandler }) => {
	const [mode, setMode] = import_react.useState(initialMode);
	const handleBack = import_react.useCallback(() => {
		if (mode !== "login") {
			setMode("login");
			return true;
		}
		onBackHome();
		return true;
	}, [mode, onBackHome]);
	import_react.useEffect(() => {
		if (!registerBackHandler) return;
		registerBackHandler(handleBack);
		return () => registerBackHandler(null);
	}, [registerBackHandler, handleBack]);
	const [fullName, setFullName] = import_react.useState("");
	const [email, setEmail] = import_react.useState("");
	const [phone, setPhone] = import_react.useState("");
	const [companyName, setCompanyName] = import_react.useState("");
	const [password, setPassword] = import_react.useState("");
	const [setupPasscode, setSetupPasscode] = import_react.useState("");
	const [resetToken, setResetToken] = import_react.useState("");
	const [showPassword, setShowPassword] = import_react.useState(false);
	const [loading, setLoading] = import_react.useState(false);
	const [error, setError] = import_react.useState(null);
	const [info, setInfo] = import_react.useState(null);
	const [previewCode, setPreviewCode] = import_react.useState(null);
	const handleSubmit = async (e) => {
		e.preventDefault();
		setError(null);
		setInfo(null);
		setPreviewCode(null);
		setLoading(true);
		try {
			if (mode === "login") {
				const res = await apiRequest("/api/auth/login", {
					method: "POST",
					body: JSON.stringify({
						email,
						password
					})
				});
				setAuthToken(res.token);
				showToast({
					kind: "success",
					title: "Signed In",
					text: "Welcome back to SmartVarfy."
				});
				onSuccess();
			} else if (mode === "register") {
				const res = await apiRequest("/api/auth/register", {
					method: "POST",
					body: JSON.stringify({
						fullName,
						email,
						phone,
						companyName,
						password
					})
				});
				setAuthToken(res.token);
				if (res.previewVerificationCode) setInfo(`Account created! Preview email OTP code: ${res.previewVerificationCode}`);
				showToast({
					kind: "success",
					title: "Account Created",
					text: "Your SmartVarfy account is ready."
				});
				onSuccess();
			} else if (mode === "claim-admin") {
				const res = await apiRequest("/api/auth/claim-admin", {
					method: "POST",
					body: JSON.stringify({
						fullName,
						email,
						password,
						setupPasscode
					})
				});
				setAuthToken(res.token);
				showToast({
					kind: "success",
					title: "Admin Activated",
					text: "Administrator access configured."
				});
				onSuccess();
			} else if (mode === "forgot") {
				const res = await apiRequest("/api/auth/forgot-password", {
					method: "POST",
					body: JSON.stringify({ email })
				});
				setInfo(res.message);
				showToast({
					kind: "success",
					text: res.message
				});
				if (res.previewResetToken) {
					setPreviewCode(res.previewResetToken);
					setResetToken(res.previewResetToken);
					setMode("reset");
				}
			} else if (mode === "reset") {
				const res = await apiRequest("/api/auth/reset-password", {
					method: "POST",
					body: JSON.stringify({
						token: resetToken,
						newPassword: password
					})
				});
				setInfo(res.message);
				showToast({
					kind: "success",
					title: "Password Updated",
					text: res.message
				});
				setPassword("");
				setMode("login");
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Something went wrong. Please try again.";
			setError(msg);
			showToast({
				kind: "error",
				text: msg
			});
		} finally {
			setLoading(false);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "min-h-screen bg-[#083D1F] flex flex-col lg:flex-row",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "hidden lg:flex lg:w-5/12 relative flex-col justify-between p-12 text-white overflow-hidden",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx("img", {
					src: "/src/assets/images/hero_lagos_fintech_1797865255272.jpg",
					alt: "Lagos financial district",
					referrerPolicy: "no-referrer",
					className: "absolute inset-0 w-full h-full object-cover opacity-25"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "absolute inset-0 bg-gradient-to-b from-[#083D1F]/85 via-[#083D1F]/90 to-[#062D17]" }),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "relative",
					children: /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onBackHome,
						className: "inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(BrandMark, { tone: "dark" })
					})
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "relative space-y-5 max-w-sm",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-3xl font-bold leading-tight",
							children: "Centralized identity verification built for trust."
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-sm text-slate-300 leading-relaxed",
							children: "Access your NGN wallet, consent-tracked NIN and BVN checks, downloadable receipts, and NDPC-aligned audit records across desktop, mobile web, and Android."
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "pt-4 border-t border-white/15 space-y-2.5 text-xs text-slate-300",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "w-4 h-4 text-emerald-400 shrink-0" }), "Scrypt password hashing & encrypted API keys"]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "w-4 h-4 text-emerald-400 shrink-0" }), "Unique idempotent references on every check"]
							})]
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "relative text-xs text-slate-500",
					children: "SmartVarfy Platform"
				})
			]
		}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
			className: "flex-1 bg-[#F3F6F4] flex items-center justify-center p-4 sm:p-8",
			children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 sm:p-8",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between mb-6",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: handleBack,
							className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:text-[#083D1F]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowLeft, { className: "w-3.5 h-3.5" }), mode === "login" ? "Back to Home" : "Back to Sign In"]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "lg:hidden",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(BrandMark, { tone: "light" })
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("h1", {
						className: "font-display text-2xl font-bold text-[#0B172A]",
						children: [
							mode === "login" && "Sign in to your account",
							mode === "register" && "Create a customer account",
							mode === "forgot" && "Reset your password",
							mode === "reset" && "Set a new password",
							mode === "claim-admin" && "Initial Super Admin Setup"
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "mt-1.5 text-sm text-slate-600",
						children: [
							mode === "login" && "Enter your email and password to access your dashboard.",
							mode === "register" && "Register to receive your NGN wallet and start verifying.",
							mode === "forgot" && "Enter your email address to generate a secure reset token.",
							mode === "reset" && "Provide the reset token and choose a strong new password.",
							mode === "claim-admin" && "One-time setup to claim the first administrator account. This form locks permanently after completion."
						]
					}),
					error && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-5 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800",
						children: error
					}),
					info && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-5 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900",
						children: info
					}),
					previewCode && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900",
						children: ["Preview reset token (SMTP not configured): ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "font-mono font-semibold break-all",
							children: previewCode
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
						onSubmit: handleSubmit,
						className: "mt-6 space-y-4",
						children: [
							(mode === "register" || mode === "claim-admin") && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1.5",
								children: "Full Name"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								required: true,
								value: fullName,
								onChange: (e) => setFullName(e.target.value),
								placeholder: "e.g. Adebayo Okafor",
								className: "w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
							})] }),
							mode !== "reset" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1.5",
								children: "Email Address"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "email",
								required: true,
								value: email,
								onChange: (e) => setEmail(e.target.value),
								placeholder: "you@company.com",
								className: "w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
							})] }),
							mode === "register" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1.5",
								children: "Phone Number"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "tel",
								required: true,
								value: phone,
								onChange: (e) => setPhone(e.target.value),
								placeholder: "0803 000 0000",
								className: "w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
							})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1.5",
								children: "Business Name (Optional)"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: companyName,
								onChange: (e) => setCompanyName(e.target.value),
								placeholder: "Your company or organization",
								className: "w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
							})] })] }),
							mode === "reset" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1.5",
								children: "Reset Token"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								required: true,
								value: resetToken,
								onChange: (e) => setResetToken(e.target.value),
								placeholder: "Paste reset token",
								className: "w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-xs focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
							})] }),
							mode !== "forgot" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1.5",
								children: mode === "reset" ? "New Password" : "Password"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "relative",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: showPassword ? "text" : "password",
									required: true,
									minLength: mode === "login" ? 1 : mode === "claim-admin" ? 10 : 8,
									value: password,
									onChange: (e) => setPassword(e.target.value),
									placeholder: mode === "claim-admin" ? "At least 10 characters" : mode === "login" ? "Enter password" : "At least 8 characters",
									className: "w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setShowPassword((v) => !v),
									"aria-label": showPassword ? "Hide password" : "Show password",
									className: "absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700",
									children: showPassword ? /* @__PURE__ */ import_jsx_runtime.jsx(EyeOff, { className: "w-4 h-4" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Eye, { className: "w-4 h-4" })
								})]
							})] }),
							mode === "claim-admin" && requiresSetupPasscode && /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								className: "block text-xs font-medium text-slate-700 mb-1.5",
								children: "Admin Setup Passcode"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "password",
								required: true,
								value: setupPasscode,
								onChange: (e) => setSetupPasscode(e.target.value),
								placeholder: "Configured ADMIN_SETUP_PASSWORD",
								className: "w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
							})] }),
							/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "submit",
								disabled: loading,
								className: "w-full py-2.5 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white transition-colors",
								children: loading ? "Please wait…" : mode === "login" ? "Sign In" : mode === "register" ? "Create Account" : mode === "forgot" ? "Send Reset Instructions" : mode === "reset" ? "Update Password" : "Create Super Admin Account"
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "mt-6 pt-5 border-t border-slate-200 flex flex-col gap-2.5 text-xs text-slate-600 text-center",
						children: [
							mode === "login" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setError(null);
									setMode("forgot");
								},
								className: "hover:text-[#0B172A]",
								children: "Forgot your password?"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
								"New to SmartVarfy?",
								" ",
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => {
										setError(null);
										setMode("register");
									},
									className: "font-semibold text-[#059669] hover:underline",
									children: "Create customer account"
								})
							] })] }),
							mode !== "login" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setError(null);
									setMode("login");
								},
								className: "font-semibold text-[#059669] hover:underline",
								children: "Return to Sign In"
							}),
							canClaimInitialAdmin && mode !== "claim-admin" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setError(null);
									setMode("claim-admin");
								},
								className: "text-slate-500 hover:text-[#0B172A]",
								children: "First-time setup: Claim Super Admin account"
							})
						]
					})
				]
			})
		})]
	});
};
export { AuthPage };
