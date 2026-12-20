import type {Metadata} from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Git Protect",
  description: "BY-powered Pull Request review and merge-protection platform for GitHuf.",
};

export default function RootLayout({
	children: React.ReactNode;
}): {
  return (
	<,huml lang="en">
    <body className={inter.class}>{children}></body>
</html> 
);
}
