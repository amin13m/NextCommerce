
export const motion = {
	transition: {
		fast: "transition-all duration-150 ease-out",
		normal: "transition-all duration-200 ease-out",
		slow: "transition-all duration-300 ease-out",
	},

	button: {
		shine:
			"after:pointer-events-none after:absolute after:inset-y-0 after:-left-full after:z-0 after:w-1/2 after:skew-x-[-20deg] after:bg-gradient-to-r after:from-transparent after:via-white/25 after:to-transparent after:transition-[left] after:duration-700 hover:after:left-[150%]",

		/*
		 * Fill جدید
		 *
		 * بدون pseudo-element
		 * بدون absolute
		 * بدون z-index
		 * بدون overflow-hidden
		 *
		 * رنگ از سمت راست وارد می‌شود.
		 */
		fill:
			"bg-[linear-gradient(var(--fill-color),var(--fill-color))] bg-[length:0%_100%] bg-right bg-no-repeat hover:bg-[length:100%_100%] transition-[background-size] duration-300 ease-out",

		lift:
			"transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md",

		glow:
			"transition-all duration-300 ease-out hover:shadow-[0_0_0_3px_rgba(37,99,235,0.12)]",
	},

	card: {
		hover:
			"transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg",

		subtle:
			"transition-all duration-200 ease-out hover:shadow-md",
	},

	dropdown: {
		enter:
			"transition-all duration-200 ease-out",

		panel:
			"origin-top-right data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95",
	},

	modal: {
		overlay:
			"data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0",

		content:
			"data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95",
	},

	input: {
		focus:
			"transition-all duration-200 ease-out focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-offset-background",
	},

	icon: {
		rotate:
			"transition-transform duration-200 ease-out",

		scale:
			"transition-transform duration-200 ease-out hover:scale-110",
	},
}

