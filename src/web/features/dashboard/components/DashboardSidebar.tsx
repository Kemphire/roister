import {
	CaretLeftIcon,
	CaretRightIcon,
	GearIcon,
	StackIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type DashboardSidebarProps = {
	collapsed: boolean;
	onToggle: () => void;
};

const linkBase =
	"flex items-center gap-3 rounded-md px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100";

export function DashboardSidebar({
	collapsed,
	onToggle,
}: DashboardSidebarProps) {
	const pathname = usePathname();
	const isActive = pathname === "/dashboard";

	return (
		<aside
			className={cn(
				"flex shrink-0 flex-col border-r border-neutral-200 bg-white py-4",
				collapsed ? "w-16 items-center px-2" : "w-60 px-4",
			)}
		>
			{!collapsed && (
				<p className="px-3 pb-4 text-lg font-semibold tracking-tight">
					roister
				</p>
			)}
			<nav className="flex flex-1 flex-col gap-1">
				<Link
					href="/dashboard"
					className={cn(
						linkBase,
						isActive && "bg-blue-50 font-medium text-primary",
					)}
				>
					<StackIcon size={18} />
					{!collapsed && <span>Campaigns</span>}
				</Link>
				<span
					aria-disabled="true"
					title="Coming soon"
					className={cn(linkBase, "cursor-not-allowed opacity-60")}
				>
					<GearIcon size={18} />
					{!collapsed && <span>Settings</span>}
				</span>
			</nav>
			<button
				type="button"
				onClick={onToggle}
				aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
				className="mt-4 inline-flex items-center justify-center rounded-md p-2 text-neutral-500 hover:bg-neutral-100"
			>
				{collapsed ? <CaretRightIcon size={18} /> : <CaretLeftIcon size={18} />}
			</button>
		</aside>
	);
}
