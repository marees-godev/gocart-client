import { Outfit, Inter } from "next/font/google";
import { Toaster } from "react-hot-toast";
import StoreProvider from "@/app/StoreProvider";
import PushPermissionPrompt from "@/components/PushPermissionPrompt";
import "./globals.css";

const outfit = Outfit({
    subsets: ["latin"],
    variable: "--font-heading",
    display: "swap",
});

const inter = Inter({
    subsets: ["latin"],
    variable: "--font-sans",
    display: "swap",
});

export const metadata = {
    title: "GoCart. — Neighbourhood Tech & Everyday Shopping",
    description: "Smart, honest shopping for electronics, audio, wearables, and everyday essentials from verified merchants.",
    icons: {
        icon: "/favicon.ico",
    },
};

export default function RootLayout({ children }) {
    return (
        <html lang="en" className={`${outfit.variable} ${inter.variable}`} suppressHydrationWarning>
            <head>
                <script
                    dangerouslySetInnerHTML={{
                        __html: `(function(){try{var raw=localStorage.getItem('gocart_ui_customization');if(!raw)return;var p=JSON.parse(raw);var t=p&&p.theme;var isDark=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(isDark){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}}catch(e){}})();`,
                    }}
                />
                <link rel="preconnect" href="https://checkout.razorpay.com" />
                <link rel="dns-prefetch" href="https://checkout.razorpay.com" />
                <link rel="preconnect" href="https://api.razorpay.com" />
                <link rel="dns-prefetch" href="https://api.razorpay.com" />
            </head>
            <body className="font-sans antialiased bg-[var(--gc-paper)] text-[var(--gc-ink)] selection:bg-[#00A63E]/15 selection:text-[#008236]">
                <StoreProvider>
                    <Toaster
                        position="top-center"
                        containerStyle={{
                            zIndex: 999999,
                        }}
                        toastOptions={{
                            className: "text-sm font-medium !bg-[var(--gc-white)] !text-[var(--gc-ink)] !border !border-[var(--gc-border)] !shadow-[var(--gc-shadow-md)] !rounded-xl",
                            duration: 4000,
                            success: {
                                iconTheme: {
                                    primary: "#00A63E",
                                    secondary: "#FFFFFF",
                                },
                            },
                        }}
                    />
                    {children}
                    <PushPermissionPrompt />
                </StoreProvider>
            </body>
        </html>
    );
}
