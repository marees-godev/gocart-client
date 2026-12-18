import { Outfit } from "next/font/google";
import { Toaster } from "react-hot-toast";
import StoreProvider from "@/app/StoreProvider";
import PushPermissionPrompt from "@/components/PushPermissionPrompt";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"] });

export const metadata = {
    title: "GoCart. - Shop smarter",
    description: "GoCart. - Shop smarter",
    icons: {
        icon: "/favicon.ico",
    },
};

export default function RootLayout({ children }) {
    return (
        <html lang="en" suppressHydrationWarning>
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
            <body className={`${outfit.className} antialiased bg-[#FAF8F4] text-[#1C1B19] dark:bg-[#171716] dark:text-[#F0EEE9]`}>
                <StoreProvider>
                    <Toaster 
                        position="top-center"
                        containerStyle={{
                            zIndex: 999999,
                        }}
                        toastOptions={{
                            className: 'text-sm font-medium',
                            duration: 4000,
                        }}
                    />
                    {children}
                    <PushPermissionPrompt />
                </StoreProvider>
            </body>
        </html>
    );
}
