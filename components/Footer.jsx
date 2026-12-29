'use client'

import Link from "next/link";
import { Mail, Phone, MapPin, MessageCircleQuestion } from "lucide-react";
import GoCartLogo from "./GoCartLogo";
import { openSupportChatbot } from "./SupportChatbot";

const Footer = () => {
    const linkSections = [
        {
            title: "Shop",
            links: [
                { text: "All Products", path: "/shop" },
                { text: "Headphones", path: "/shop?category=Headphones" },
                { text: "Earbuds", path: "/shop?category=Earbuds" },
                { text: "Watches", path: "/shop?category=Watch" },
                { text: "Best Sellers", path: "/best-selling" },
            ],
        },
        {
            title: "GoCart",
            links: [
                { text: "Home", path: "/" },
                { text: "GoCart Plus", path: "/pricing" },
                { text: "Sell on GoCart", path: "/create-store" },
                { text: "Your Orders", path: "/orders" },
            ],
        },
    ];

    return (
        <footer className="bg-[var(--gc-white)] border-t border-[var(--gc-border)] mt-12">
            <div className="gc-container py-12 sm:py-14">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[var(--gc-border)]">
                    {/* Brand column */}
                    <div className="md:col-span-5 space-y-4">
                        <GoCartLogo size="lg" />
                        <p className="max-w-sm text-sm text-[var(--gc-muted)] leading-relaxed">
                            Your neighbourhood tech and everyday essentials store. Honest pricing, verified merchants, and gear that earns its spot on your desk.
                        </p>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--gc-slate)] bg-[var(--gc-green-wash)] px-3 py-1.5 rounded-full border border-[#00A63E]/20">
                                <span className="size-2 rounded-full bg-[#00A63E]" aria-hidden="true" />
                                Free delivery on orders above ₹499 · 7-day easy returns
                            </div>
                            <button
                                type="button"
                                onClick={openSupportChatbot}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--gc-green-deep)] hover:text-white bg-[var(--gc-surface)] hover:bg-[#008236] px-3 py-1.5 rounded-full border border-[var(--gc-border)] hover:border-[#008236] transition-colors cursor-pointer"
                            >
                                <MessageCircleQuestion size={13} />
                                <span>24/7 Support Chat</span>
                            </button>
                        </div>
                    </div>

                    {/* Navigation columns */}
                    <div className="md:col-span-4 grid grid-cols-2 gap-8 text-sm">
                        {linkSections.map((section) => (
                            <div key={section.title}>
                                <h3 className="font-heading font-semibold text-[var(--gc-ink)] mb-4 text-sm tracking-wide">
                                    {section.title}
                                </h3>
                                <ul className="space-y-2.5 text-[var(--gc-muted)]">
                                    {section.links.map((link) => (
                                        <li key={link.text}>
                                            <Link
                                                href={link.path}
                                                className="hover:text-[var(--gc-green-deep)] transition-colors"
                                            >
                                                {link.text}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>

                    {/* Verified Contact column */}
                    <div className="md:col-span-3 text-sm">
                        <h3 className="font-heading font-semibold text-[var(--gc-ink)] mb-4 text-sm tracking-wide">
                            Contact Us
                        </h3>
                        <ul className="space-y-3 text-[var(--gc-muted)]">
                            <li>
                                <a
                                    href="tel:+13464220663"
                                    className="flex items-start gap-2.5 hover:text-[var(--gc-green-deep)] transition-colors"
                                >
                                    <Phone size={15} className="mt-0.5 shrink-0 text-[var(--gc-green)]" />
                                    <span className="tabular-nums">+1 (346) 422 0663</span>
                                </a>
                            </li>
                            <li>
                                <a
                                    href="mailto:help-center-kanban@outlook.com"
                                    className="flex items-start gap-2.5 hover:text-[var(--gc-green-deep)] transition-colors break-all"
                                >
                                    <Mail size={15} className="mt-0.5 shrink-0 text-[var(--gc-green)]" />
                                    <span>help-center-kanban@outlook.com</span>
                                </a>
                            </li>
                            <li className="flex items-start gap-2.5">
                                <MapPin size={15} className="mt-0.5 shrink-0 text-[var(--gc-green)]" />
                                <span className="leading-relaxed">
                                    1/B, 2nd &amp; 3rd Floor, GV Complex, Bye Pass Road, SS Colony, Madurai – 625016
                                </span>
                            </li>
                        </ul>
                    </div>
                </div>

                <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[var(--gc-muted)]">
                    <p>© {new Date().getFullYear()} GoCart. All rights reserved.</p>
                    <p className="flex items-center gap-1.5">
                        <span className="size-1.5 rounded-full bg-[#00A63E]" aria-hidden="true" />
                        Built for reliable everyday shopping
                    </p>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
