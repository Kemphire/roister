import { GearIcon, StackIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
	type KeyboardEvent,
	type PointerEvent,
	useEffect,
	useRef,
	useState,
} from "react";
import { cn } from "@/lib/utils";

export const SIDEBAR_DEFAULT_WIDTH = 264;
export const SIDEBAR_MIN_WIDTH = 208;
export const SIDEBAR_MAX_WIDTH = 360;

export const SIDEBAR_WIDTH_STORAGE_KEY = "roister:sidebar-width";

export function clampSidebarWidth(width: number) {
	return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width));
}

type DashboardSidebarProps = {
	width: number;
	onWidthChange: (width: number) => void;
};

type DragState = {
	startX: number;
	startWidth: number;
};

const linkBase =
	"group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900";

const linkActive =
	"bg-primary/10 font-medium text-primary hover:bg-primary/10 hover:text-primary";

export function DashboardSidebar({
	width,
	onWidthChange,
}: DashboardSidebarProps) {
	const pathname = usePathname();
	const isActive = pathname === "/dashboard";
	const isSettingsActive = pathname.startsWith("/dashboard/settings");
	const dragState = useRef<DragState | null>(null);
	const [isDragging, setIsDragging] = useState(false);

	const stopDragging = () => {
		if (!dragState.current) {
			return;
		}

		dragState.current = null;
		setIsDragging(false);
		document.body.classList.remove("select-none", "cursor-col-resize");
	};

	useEffect(() => {
		return () => {
			document.body.classList.remove("select-none", "cursor-col-resize");
		};
	}, []);

	const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0) {
			return;
		}

		event.preventDefault();
		event.currentTarget.setPointerCapture(event.pointerId);
		dragState.current = { startX: event.clientX, startWidth: width };
		setIsDragging(true);
		document.body.classList.add("select-none");
		document.body.classList.add("cursor-col-resize");
	};

	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const drag = dragState.current;

		if (!drag) {
			return;
		}

		onWidthChange(
			clampSidebarWidth(drag.startWidth + (event.clientX - drag.startX)),
		);
	};

	const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}

		stopDragging();
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		let nextWidth: number | null = null;

		switch (event.key) {
			case "ArrowLeft":
				nextWidth = width - 16;
				break;
			case "ArrowRight":
				nextWidth = width + 16;
				break;
			case "Home":
				nextWidth = SIDEBAR_MIN_WIDTH;
				break;
			case "End":
				nextWidth = SIDEBAR_MAX_WIDTH;
				break;
			default:
				return;
		}

		event.preventDefault();
		onWidthChange(clampSidebarWidth(nextWidth));
	};

	return (
		<aside
			style={{ width }}
			className="relative flex shrink-0 flex-col border-r border-neutral-200 bg-white"
		>
			<div className="px-5 pt-6 pb-5">
				<p className="truncate text-xl font-semibold tracking-tight text-neutral-900">
					roister
				</p>
			</div>

			<nav className="flex flex-1 flex-col gap-1 px-3">
				<Link
					href="/dashboard"
					className={cn(linkBase, isActive && linkActive)}
				>
					<StackIcon
						size={18}
						weight={isActive ? "fill" : "regular"}
						className={cn(
							"shrink-0 transition-colors",
							isActive
								? "text-primary"
								: "text-neutral-400 group-hover:text-neutral-600",
						)}
					/>
					<span className="min-w-0 truncate">Campaigns</span>
				</Link>
				<Link
					href="/dashboard/settings"
					className={cn(linkBase, isSettingsActive && linkActive)}
				>
					<GearIcon
						size={18}
						weight={isSettingsActive ? "fill" : "regular"}
						className={cn(
							"shrink-0 transition-colors",
							isSettingsActive
								? "text-primary"
								: "text-neutral-400 group-hover:text-neutral-600",
						)}
					/>
					<span className="min-w-0 truncate">Settings</span>
				</Link>
			</nav>

			{/* biome-ignore lint/a11y/useSemanticElements: the resize handle needs pointer handlers and focus, so it cannot be a static <hr>. */}
			<div
				role="separator"
				aria-orientation="vertical"
				aria-label="Resize sidebar"
				aria-valuemin={SIDEBAR_MIN_WIDTH}
				aria-valuemax={SIDEBAR_MAX_WIDTH}
				aria-valuenow={Math.round(width)}
				tabIndex={0}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerEnd}
				onPointerCancel={handlePointerEnd}
				onLostPointerCapture={stopDragging}
				onDoubleClick={() => onWidthChange(SIDEBAR_DEFAULT_WIDTH)}
				onKeyDown={handleKeyDown}
				className="group absolute inset-y-0 -right-1.5 z-10 w-3 cursor-col-resize touch-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
			>
				<span
					aria-hidden="true"
					className={cn(
						"absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent transition-colors duration-150 group-hover:bg-primary/40 group-focus-visible:bg-primary/50",
						isDragging && "bg-primary/60",
					)}
				/>
			</div>
		</aside>
	);
}
