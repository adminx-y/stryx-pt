// Sample inputs so the Copilot and Import Hub can be demoed without real scanner files.

export const SAMPLE_NOTES = `found idor on GET /v2/cards/{cardId}/limits - changing cardId to another customer's card returns their limits + last4 + daily spend.
also PATCH same endpoint lets me raise THEIR limit to 50000 SAR. tested with test users cust_a / cust_b on staging.
token scope is cards:write but no ownership check

PATCH /v2/cards/4410098812/limits HTTP/1.1
Host: api.riyadhpay.sa
Authorization: Bearer <cust_a token>
Content-Type: application/json

{"daily_limit": 50000}

HTTP/1.1 200 OK
{"card_id":4410098812,"daily_limit":50000,"owner":"cust_b"}`;

export const SAMPLE_BURP = `<?xml version="1.0"?>
<issues burpVersion="2025.10" exportTime="Wed Dec 09 21:14:02 AST 2026">
  <issue>
    <serialNumber>7781223901</serialNumber>
    <type>1049088</type>
    <name>SQL injection</name>
    <host ip="185.24.112.20">https://portal.riyadhpay.sa</host>
    <path>/api/invoices/export</path>
    <location>/api/invoices/export [from parameter]</location>
    <severity>High</severity>
    <confidence>Firm</confidence>
    <issueBackground><![CDATA[SQL injection vulnerabilities arise when user-controllable data is incorporated into database SQL queries in an unsafe manner.]]></issueBackground>
    <remediationBackground><![CDATA[Use parameterized queries (prepared statements) for all database access.]]></remediationBackground>
    <issueDetail><![CDATA[The <b>from</b> parameter appears to be vulnerable to SQL injection attacks. The payload <b>'||pg_sleep(10)--</b> was submitted and the application took 10021 milliseconds to respond.]]></issueDetail>
    <requestresponse><request base64="false"><![CDATA[GET /api/invoices/export?from=2026-01-01'||pg_sleep(10)--&to=2026-12-01 HTTP/1.1
Host: portal.riyadhpay.sa
Cookie: rp_session=REDACTED]]></request></requestresponse>
    <vulnerabilityClassifications><![CDATA[<ul><li><a href="https://cwe.mitre.org/data/definitions/89.html">CWE-89: SQL Injection</a></li></ul>]]></vulnerabilityClassifications>
  </issue>
  <issue>
    <serialNumber>7781223902</serialNumber>
    <type>5245360</type>
    <name>Cross-origin resource sharing: arbitrary origin trusted</name>
    <host ip="185.24.112.17">https://api.riyadhpay.sa</host>
    <path>/v2/profile</path>
    <location>/v2/profile</location>
    <severity>Medium</severity>
    <confidence>Certain</confidence>
    <issueDetail><![CDATA[The application reflects the Origin header in Access-Control-Allow-Origin and sets Access-Control-Allow-Credentials: true.]]></issueDetail>
    <remediationBackground><![CDATA[Only allow trusted origins in the CORS policy.]]></remediationBackground>
    <requestresponse><request base64="false"><![CDATA[GET /v2/profile HTTP/1.1
Host: api.riyadhpay.sa
Origin: https://evil.example]]></request></requestresponse>
    <vulnerabilityClassifications><![CDATA[<ul><li>CWE-942: Permissive Cross-domain Policy</li></ul>]]></vulnerabilityClassifications>
  </issue>
  <issue>
    <serialNumber>7781223903</serialNumber>
    <type>5245344</type>
    <name>Strict transport security not enforced</name>
    <host ip="185.24.112.20">https://portal.riyadhpay.sa</host>
    <path>/</path>
    <location>/</location>
    <severity>Low</severity>
    <confidence>Certain</confidence>
    <issueDetail><![CDATA[The application fails to prevent users from connecting to it over unencrypted connections (HSTS max-age too short).]]></issueDetail>
    <remediationBackground><![CDATA[Set Strict-Transport-Security with a long max-age and includeSubDomains.]]></remediationBackground>
  </issue>
</issues>`;

export const SAMPLE_NUCLEI = `{"template-id":"aws-s3-bucket-public-listing","info":{"name":"AWS S3 Bucket Public Listing","severity":"high","description":"S3 bucket allows anonymous ListBucket.","classification":{"cwe-id":["cwe-732"]},"remediation":"Enable S3 Block Public Access."},"type":"http","host":"https://rp-statements-archive.s3.me-central-1.amazonaws.com","matched-at":"https://rp-statements-archive.s3.me-central-1.amazonaws.com/?list-type=2","extracted-results":["statements/2025/12/1000048211.pdf"],"curl-command":"curl -X GET 'https://rp-statements-archive.s3.me-central-1.amazonaws.com/?list-type=2'"}
{"template-id":"aws-metadata-ssrf","info":{"name":"SSRF to AWS Instance Metadata via webhook URL","severity":"critical","description":"The merchant webhook tester fetches arbitrary URLs including 169.254.169.254.","classification":{"cwe-id":["cwe-918"]}},"type":"http","host":"https://merchants.riyadhpay.sa","matched-at":"https://merchants.riyadhpay.sa/api/webhooks/test?url=http://169.254.169.254/latest/meta-data/iam/security-credentials/","request":"POST /api/webhooks/test HTTP/1.1\\nHost: merchants.riyadhpay.sa\\nContent-Type: application/json\\n\\n{\\"url\\":\\"http://169.254.169.254/latest/meta-data/iam/security-credentials/\\"}"}
{"template-id":"graphql-introspection","info":{"name":"GraphQL Introspection Enabled","severity":"info","description":"GraphQL introspection query is enabled."},"type":"http","host":"https://api.riyadhpay.sa","matched-at":"https://api.riyadhpay.sa/graphql"}`;

export const SAMPLE_NMAP = `<?xml version="1.0" encoding="UTF-8"?>
<nmaprun scanner="nmap" args="nmap -sV --script ssl-enum-ciphers -oX - 185.24.112.16/28" version="7.95">
<host><status state="up"/><address addr="185.24.112.21" addrtype="ipv4"/>
<ports>
<port protocol="tcp" portid="443"><state state="open"/><service name="https" product="nginx" version="1.24.0"/></port>
<port protocol="tcp" portid="6379"><state state="open"/><service name="redis" product="Redis key-value store" version="6.0.16"/></port>
<port protocol="tcp" portid="22"><state state="open"/><service name="ssh" product="OpenSSH" version="9.6p1"/></port>
</ports></host>
<host><status state="up"/><address addr="185.24.112.18" addrtype="ipv4"/>
<ports>
<port protocol="tcp" portid="443"><state state="open"/><service name="https" product="F5 BIG-IP"/><script id="ssl-enum-ciphers" output="TLSv1.0: TLS_RSA_WITH_AES_128_CBC_SHA - A&#10;TLSv1.1: TLS_RSA_WITH_AES_128_CBC_SHA - A&#10;least strength: C"/></port>
</ports></host>
</nmaprun>`;

export const SAMPLE_ZAP = `{"@programName":"ZAP","@version":"2.16.0","site":[{"@name":"https://portal.riyadhpay.sa","alerts":[
{"alert":"Content Security Policy (CSP) Header Not Set","riskcode":"2","confidence":"3","desc":"<p>Content Security Policy (CSP) is an added layer of security...</p>","solution":"<p>Configure the web server to set the Content-Security-Policy header.</p>","cweid":"693","instances":[{"uri":"https://portal.riyadhpay.sa/","method":"GET"}]},
{"alert":"Cross Site Scripting (Reflected)","riskcode":"3","confidence":"2","desc":"<p>The redirect parameter is reflected into the page without encoding.</p>","solution":"<p>Encode output and validate input.</p>","cweid":"79","instances":[{"uri":"https://portal.riyadhpay.sa/login?redirect=%22%3E%3Cscript%3Ealert(1)%3C%2Fscript%3E","method":"GET","param":"redirect","attack":"\\"><script>alert(1)</script>","evidence":"<script>alert(1)</script>"}]},
{"alert":"Cookie Without Secure Flag","riskcode":"1","confidence":"2","desc":"<p>A cookie has been set without the secure flag.</p>","solution":"<p>Set the Secure flag on all cookies.</p>","cweid":"614","instances":[{"uri":"https://portal.riyadhpay.sa/","method":"GET","param":"lang"}]}
]}]}`;

export const SAMPLES = { notes: SAMPLE_NOTES, burp: SAMPLE_BURP, nuclei: SAMPLE_NUCLEI, nmap: SAMPLE_NMAP, zap: SAMPLE_ZAP };
