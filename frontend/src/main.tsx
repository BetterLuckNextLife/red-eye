import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { App } from "./App";
import "@kaspersky/hexa-ui/design-system/global-style/styles.css";
import "./index.css";
import "./styles/hexa.css";
import { ThemeProvider, GlobalStyle } from "@kaspersky/hexa-ui/design-system";

const rootElement = document.getElementById("root")!;
const root = ReactDOM.createRoot(rootElement);

root.render(
	<React.StrictMode>
		<ThemeProvider theme="dark">
        <GlobalStyle />
        <QueryClientProvider client={queryClient}>
			<App />
		</QueryClientProvider>
      </ThemeProvider>
	</React.StrictMode>
);
