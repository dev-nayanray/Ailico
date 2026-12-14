<?xml version="1.0" encoding="UTF-8"?>
<!--
  Styles the RSS feed so people who open /rss.xml in a browser see an explanation
  and a subscribe link instead of raw XML. Feed readers ignore this file.
-->
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:atom="http://www.w3.org/2005/Atom">
	<xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes" />
	<xsl:template match="/rss">
		<html lang="en">
			<head>
				<meta charset="UTF-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<title><xsl:value-of select="channel/title" /> — RSS feed</title>
				<style>
					body { margin: 0; padding: 3rem 1.5rem; font: 17px/1.6 system-ui, -apple-system, 'Segoe UI', sans-serif; color: #16181d; background: #fbfaf7; }
					main { max-width: 40rem; margin: 0 auto; }
					h1 { font-size: 1.75rem; line-height: 1.2; margin: 0.5rem 0; }
					p { color: #49505e; }
					a { color: #14396e; }
					code { font-size: 0.9em; background: #f3f1ea; padding: 0.1em 0.4em; border-radius: 4px; }
					ol { padding-left: 1.25rem; }
					li { margin: 0.75rem 0; }
					li small { display: block; color: #5c6373; }
				</style>
			</head>
			<body>
				<main>
					<p><strong>RSS feed</strong></p>
					<h1><xsl:value-of select="channel/title" /></h1>
					<p><xsl:value-of select="channel/description" /></p>
					<p>
						This is a machine-readable feed. Copy the address from your browser's address bar into a
						feed reader (for example NetNewsWire, Feedly, Inoreader or Reeder) to get new articles
						automatically.
					</p>
					<h2>Recent articles</h2>
					<ol>
						<xsl:for-each select="channel/item">
							<li>
								<a>
									<xsl:attribute name="href"><xsl:value-of select="link" /></xsl:attribute>
									<xsl:value-of select="title" />
								</a>
								<small><xsl:value-of select="pubDate" /></small>
							</li>
						</xsl:for-each>
					</ol>
				</main>
			</body>
		</html>
	</xsl:template>
</xsl:stylesheet>
