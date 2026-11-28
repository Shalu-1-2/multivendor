<?php

/*
 * Bill (invoice) PDF: koi library nahi chahiye, sirf PHP.
 * Standard Helvetica font use hota hai, isliye:
 *   - Rupee sign ki jagah "Rs." likha jata hai
 *   - Sirf English/Latin akshar chhapte hain (Hindi akshar "?" ban jate hain)
 */

class SimplePdf
{
    const PAGE_W = 595.28;
    const PAGE_H = 841.89;

    private array $pages = [];
    private string $buf = '';
    private bool $hasPage = false;

    // Helvetica ki chaudai (1000 units), characters 32..126
    private static array $helv = [
        278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
        556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
        1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
        667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
        333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
        556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
    ];

    private static array $helvBold = [
        278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
        556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
        975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
        667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
        333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
        611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
    ];

    public function addPage(): void
    {
        if ($this->hasPage) {
            $this->pages[] = $this->buf;
        }
        $this->buf     = '';
        $this->hasPage = true;
    }

    private static function n(float $v): string
    {
        return rtrim(rtrim(number_format($v, 2, '.', ''), '0'), '.') ?: '0';
    }

    private static function color(array $c): string
    {
        return self::n($c[0] / 255) . ' ' . self::n($c[1] / 255) . ' ' . self::n($c[2] / 255);
    }

    private static function encode(string $s): string
    {
        $s = str_replace(['₹', "\t"], ['Rs. ', ' '], $s);
        $s = preg_replace('/[\x00-\x1F]/', ' ', $s);

        if (function_exists('iconv')) {
            $out = @iconv('UTF-8', 'Windows-1252//TRANSLIT//IGNORE', $s);
            if ($out !== false) {
                return $out;
            }
        }

        if (function_exists('mb_convert_encoding')) {
            return mb_convert_encoding($s, 'Windows-1252', 'UTF-8');
        }

        return preg_replace('/[^\x20-\x7E]/', '?', $s);
    }

    private static function escape(string $s): string
    {
        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $s);
    }

    private function widthEncoded(string $enc, float $size, bool $bold): float
    {
        $table = $bold ? self::$helvBold : self::$helv;
        $total = 0;
        $len   = strlen($enc);

        for ($i = 0; $i < $len; $i++) {
            $c = ord($enc[$i]);
            $total += ($c >= 32 && $c <= 126) ? $table[$c - 32] : 556;
        }

        return $total * $size / 1000;
    }

    public function textWidth(string $text, float $size, bool $bold = false): float
    {
        return $this->widthEncoded(self::encode($text), $size, $bold);
    }

    /** Lamba text kaatkar "..." laga deta hai */
    public function fit(string $text, float $maxWidth, float $size, bool $bold = false): string
    {
        if ($this->textWidth($text, $size, $bold) <= $maxWidth) {
            return $text;
        }

        while (mb_strlen($text) > 1 && $this->textWidth($text . '...', $size, $bold) > $maxWidth) {
            $text = mb_substr($text, 0, -1);
        }

        return $text . '...';
    }

    /** Text ko line me todta hai taaki maxWidth se bahar na jaye */
    public function wrap(string $text, float $maxWidth, float $size, bool $bold = false): array
    {
        $lines = [];

        foreach (preg_split('/\R/', $text) as $para) {
            $words = preg_split('/\s+/', trim($para), -1, PREG_SPLIT_NO_EMPTY);

            if (!$words) {
                $lines[] = '';
                continue;
            }

            $line = '';
            foreach ($words as $word) {
                $try = $line === '' ? $word : $line . ' ' . $word;

                if ($this->textWidth($try, $size, $bold) <= $maxWidth) {
                    $line = $try;
                    continue;
                }

                if ($line !== '') {
                    $lines[] = $line;
                }

                // Bahut lamba shabd: akshar-akshar karke todo
                while ($this->textWidth($word, $size, $bold) > $maxWidth && mb_strlen($word) > 1) {
                    $cut = mb_strlen($word);
                    while ($cut > 1 && $this->textWidth(mb_substr($word, 0, $cut), $size, $bold) > $maxWidth) {
                        $cut--;
                    }
                    $lines[] = mb_substr($word, 0, $cut);
                    $word    = mb_substr($word, $cut);
                }

                $line = $word;
            }

            $lines[] = $line;
        }

        return $lines;
    }

    /** y upar se naapa jata hai (top = 0) */
    public function rect(float $x, float $y, float $w, float $h, array $fill): void
    {
        $py = self::PAGE_H - $y - $h;

        $this->buf .= self::color($fill) . ' rg '
            . self::n($x) . ' ' . self::n($py) . ' ' . self::n($w) . ' ' . self::n($h) . " re f\n";
    }

    public function line(float $x1, float $y1, float $x2, float $y2, array $color = [226, 228, 236], float $width = 0.8): void
    {
        $this->buf .= self::color($color) . ' RG ' . self::n($width) . ' w '
            . self::n($x1) . ' ' . self::n(self::PAGE_H - $y1) . ' m '
            . self::n($x2) . ' ' . self::n(self::PAGE_H - $y2) . " l S\n";
    }

    /** y = text ki baseline (upar se). align: L, R, C (width ke andar) */
    public function text(
        float $x,
        float $y,
        string $text,
        float $size = 10,
        bool $bold = false,
        array $color = [31, 41, 55],
        string $align = 'L',
        float $width = 0
    ): void {
        $enc = self::encode($text);
        $w   = $this->widthEncoded($enc, $size, $bold);

        if ($align === 'R') {
            $x = $x + $width - $w;
        } elseif ($align === 'C') {
            $x = $x + ($width - $w) / 2;
        }

        $this->buf .= 'BT ' . self::color($color) . ' rg /' . ($bold ? 'F2' : 'F1') . ' '
            . self::n($size) . ' Tf ' . self::n($x) . ' ' . self::n(self::PAGE_H - $y)
            . ' Td (' . self::escape($enc) . ") Tj ET\n";
    }

    public function output(): string
    {
        if ($this->hasPage) {
            $this->pages[] = $this->buf;
            $this->hasPage = false;
        }

        $count   = count($this->pages);
        $objects = [];

        $kids = [];
        for ($i = 0; $i < $count; $i++) {
            $kids[] = (5 + 2 * $i) . ' 0 R';
        }

        $objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
        $objects[2] = '<< /Type /Pages /Kids [' . implode(' ', $kids) . '] /Count ' . $count . ' >>';
        $objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
        $objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

        foreach ($this->pages as $i => $content) {
            $pageNo    = 5 + 2 * $i;
            $contentNo = 6 + 2 * $i;

            $objects[$pageNo] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents '
                . $contentNo . ' 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>';
            $objects[$contentNo] = '<< /Length ' . strlen($content) . " >>\nstream\n" . $content . 'endstream';
        }

        ksort($objects);

        $pdf     = "%PDF-1.4\n";
        $offsets = [];

        foreach ($objects as $num => $body) {
            $offsets[$num] = strlen($pdf);
            $pdf .= $num . " 0 obj\n" . $body . "\nendobj\n";
        }

        $xref = strlen($pdf);
        $size = max(array_keys($objects)) + 1;

        $pdf .= "xref\n0 $size\n0000000000 65535 f \n";
        for ($n = 1; $n < $size; $n++) {
            $pdf .= sprintf('%010d 00000 n ', $offsets[$n]) . "\n";
        }

        $pdf .= "trailer\n<< /Size $size /Root 1 0 R >>\nstartxref\n$xref\n%%EOF";

        return $pdf;
    }
}

/** Rs. 1,23,456.00 (Indian grouping) */
function format_inr(float $value): string
{
    $neg   = $value < 0;
    $parts = explode('.', number_format(abs($value), 2, '.', ''));
    $int   = $parts[0];

    if (strlen($int) > 3) {
        $last3 = substr($int, -3);
        $rest  = substr($int, 0, -3);
        $rest  = preg_replace('/\B(?=(\d{2})+(?!\d))/', ',', $rest);
        $int   = $rest . ',' . $last3;
    }

    return ($neg ? '-' : '') . 'Rs. ' . $int . '.' . $parts[1];
}

function format_qty($value): string
{
    return rtrim(rtrim(number_format((float)$value, 2, '.', ''), '0'), '.') ?: '0';
}

function pdf_date(?string $value): string
{
    if (!$value) {
        return '-';
    }

    $time = strtotime($value);

    return $time ? date('d M Y', $time) : '-';
}

/**
 * Bill ka saara data ek jagah. Admin ya customer ke hisaab se ownership check hoti hai.
 * Bill tabhi hota hai jab customer order accept kar chuka ho.
 */
function load_invoice_data(mysqli $conn, int $orderId, ?int $adminId, ?int $customerId): ?array
{
    $where  = 'i.order_id = ?';
    $types  = 'i';
    $params = [$orderId];

    if ($adminId !== null) {
        $where .= ' AND o.admin_id = ?';
        $types .= 'i';
        $params[] = $adminId;
    }

    if ($customerId !== null) {
        $where .= ' AND o.customer_id = ?';
        $types .= 'i';
        $params[] = $customerId;
    }

    $stmt = $conn->prepare(
        "SELECT i.invoice_no, i.generated_at,
                o.id AS order_id, o.order_no, o.final_price, o.awb_number,
                o.expected_delivery_date, o.due_date, o.created_at AS order_date,
                a.company_name, a.address AS shop_address, a.city AS shop_city,
                a.pincode AS shop_pincode, a.mobile AS shop_mobile, a.email AS shop_email,
                c.name AS customer_name, c.mobile AS customer_mobile,
                c.address AS customer_address, c.city AS customer_city, c.pincode AS customer_pincode
         FROM invoices i
         JOIN orders o    ON o.id = i.order_id
         JOIN admins a    ON a.id = o.admin_id
         JOIN customers c ON c.id = o.customer_id
         WHERE $where
         LIMIT 1"
    );
    $stmt->bind_param($types, ...$params);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$row) {
        return null;
    }

    $stmt = $conn->prepare(
        "SELECT product_name, unit, quantity, assigned_quantity FROM order_items WHERE order_id = ? ORDER BY id"
    );
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $items = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $stmt->close();

    $stmt = $conn->prepare(
        "SELECT amount, type, method, paid_on, status FROM payments WHERE order_id = ? ORDER BY id"
    );
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $payments = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $stmt->close();

    $paid    = 0.0;
    $pending = 0.0;
    foreach ($payments as $p) {
        if ($p['status'] === 'confirmed') {
            $paid += (float)$p['amount'];
        } elseif ($p['status'] === 'pending') {
            $pending += (float)$p['amount'];
        }
    }

    $final = (float)$row['final_price'];

    return [
        'invoice' => ['invoice_no' => $row['invoice_no'], 'date' => $row['generated_at']],
        'order'   => [
            'order_no'   => $row['order_no'],
            'order_date' => $row['order_date'],
            'awb'        => $row['awb_number'],
            'delivery'   => $row['expected_delivery_date'],
            'due_date'   => $row['due_date'],
        ],
        'shop' => [
            'name'    => $row['company_name'],
            'address' => $row['shop_address'],
            'city'    => $row['shop_city'],
            'pincode' => $row['shop_pincode'],
            'mobile'  => $row['shop_mobile'],
            'email'   => $row['shop_email'],
        ],
        'customer' => [
            'name'    => $row['customer_name'],
            'mobile'  => $row['customer_mobile'],
            'address' => $row['customer_address'],
            'city'    => $row['customer_city'],
            'pincode' => $row['customer_pincode'],
        ],
        'items'    => $items,
        'payments' => $payments,
        'totals'   => [
            'final'   => $final,
            'paid'    => $paid,
            'pending' => $pending,
            'due'     => max($final - $paid, 0),
        ],
    ];
}

function build_invoice_pdf(array $d): string
{
    $pdf = new SimplePdf();
    $pdf->addPage();

    $L = 40.0;
    $R = SimplePdf::PAGE_W - 40.0;
    $W = $R - $L;

    $purple = [109, 40, 217];
    $dark   = [31, 41, 55];
    $grey   = [107, 114, 128];
    $white  = [255, 255, 255];
    $soft   = [245, 243, 255];
    $stripe = [250, 250, 252];

    $shop     = $d['shop'];
    $customer = $d['customer'];
    $order    = $d['order'];
    $totals   = $d['totals'];

    /* ---------- Header band ---------- */
    $pdf->rect(0, 0, SimplePdf::PAGE_W, 96, $purple);
    $pdf->text($L, 40, $pdf->fit($shop['name'], 330, 20, true), 20, true, $white);

    $shopPlace = trim(implode(' - ', array_filter([$shop['city'], $shop['pincode']])));
    $shopLines = array_filter([
        $shop['address'] ? $pdf->fit($shop['address'], 330, 9) : null,
        $shopPlace !== '' ? $shopPlace : null,
        'Mobile: ' . $shop['mobile'] . ($shop['email'] ? '   Email: ' . $shop['email'] : ''),
    ]);

    $hy = 57;
    foreach ($shopLines as $line) {
        $pdf->text($L, $hy, $line, 9, false, [226, 220, 252]);
        $hy += 12;
    }

    $pdf->text($L, 46, 'INVOICE', 24, true, $white, 'R', $W);
    $pdf->text($L, 64, $d['invoice']['invoice_no'], 10, false, [226, 220, 252], 'R', $W);

    /* ---------- Bill to + order details ---------- */
    $y = 128;

    $pdf->text($L, $y, 'BILL TO', 8, true, $grey);
    $pdf->text($L, $y + 16, $pdf->fit($customer['name'], 240, 12, true), 12, true, $dark);

    $cy = $y + 31;
    $addrLines = $pdf->wrap((string)$customer['address'], 240, 10);
    foreach ($addrLines as $line) {
        if ($line !== '') {
            $pdf->text($L, $cy, $line, 10, false, $grey);
            $cy += 13;
        }
    }

    $place = trim(implode(' - ', array_filter([$customer['city'], $customer['pincode']])));
    if ($place !== '') {
        $pdf->text($L, $cy, $place, 10, false, $grey);
        $cy += 13;
    }
    $pdf->text($L, $cy, 'Mobile: ' . $customer['mobile'], 10, false, $grey);
    $cy += 13;

    $detail = [
        ['Invoice date', pdf_date($d['invoice']['date'])],
        ['Order no', $order['order_no']],
        ['Order date', pdf_date($order['order_date'])],
    ];
    if ($order['delivery']) {
        $detail[] = ['Expected delivery', pdf_date($order['delivery'])];
    }
    if ($order['awb']) {
        $detail[] = ['AWB number', $order['awb']];
    }

    $rx = 330.0;
    $rw = $R - $rx;
    $ry = $y;
    $pdf->text($rx, $ry, 'ORDER DETAILS', 8, true, $grey);
    $ry += 16;
    foreach ($detail as $row) {
        $pdf->text($rx, $ry, $row[0], 10, false, $grey);
        $pdf->text($rx, $ry, $pdf->fit((string)$row[1], 120, 10, true), 10, true, $dark, 'R', $rw);
        $ry += 15;
    }

    $y = max($cy, $ry) + 20;

    /* ---------- Items table ---------- */
    $drawHeader = function (float $top) use ($pdf, $L, $W, $purple, $white): void {
        $pdf->rect($L, $top, $W, 24, $purple);
        $pdf->text($L + 10, $top + 16, '#', 9, true, $white);
        $pdf->text($L + 36, $top + 16, 'ITEM', 9, true, $white);
        $pdf->text($L + 340, $top + 16, 'UNIT', 9, true, $white);
        $pdf->text($L, $top + 16, 'QUANTITY', 9, true, $white, 'R', $W - 10);
    };

    $drawHeader($y);
    $y += 24;

    $n = 0;
    foreach ($d['items'] as $item) {
        $n++;
        $nameLines = $pdf->wrap((string)$item['product_name'], 290, 10);
        $rowH      = max(count($nameLines), 1) * 13 + 12;

        if ($y + $rowH > 760) {
            $pdf->addPage();
            $y = 50;
            $drawHeader($y);
            $y += 24;
        }

        if ($n % 2 === 0) {
            $pdf->rect($L, $y, $W, $rowH, $stripe);
        }

        $assigned = $item['assigned_quantity'] !== null ? $item['assigned_quantity'] : $item['quantity'];
        $qtyText  = format_qty($assigned);
        if ((float)$assigned != (float)$item['quantity']) {
            $qtyText .= ' (ordered ' . format_qty($item['quantity']) . ')';
        }

        $ty = $y + 15;
        $pdf->text($L + 10, $ty, (string)$n, 10, false, $grey);
        foreach ($nameLines as $line) {
            $pdf->text($L + 36, $ty, $line, 10, false, $dark);
            $ty += 13;
        }
        $pdf->text($L + 340, $y + 15, (string)$item['unit'], 10, false, $dark);
        $pdf->text($L, $y + 15, $qtyText, 10, true, $dark, 'R', $W - 10);

        $y += $rowH;
        $pdf->line($L, $y, $R, $y);
    }

    /* ---------- Totals ---------- */
    $y += 20;

    $needed = 130 + (count($d['payments']) > 0 ? 40 + count($d['payments']) * 16 : 0);
    if ($y + $needed > 770) {
        $pdf->addPage();
        $y = 50;
    }

    $bx = 320.0;
    $bw = $R - $bx;

    $pdf->text($bx, $y, 'Final price', 11, true, $dark);
    $pdf->text($bx, $y, format_inr($totals['final']), 12, true, $dark, 'R', $bw);
    $y += 20;

    $pdf->text($bx, $y, 'Paid (confirmed)', 10, false, $grey);
    $pdf->text($bx, $y, format_inr($totals['paid']), 10, false, $dark, 'R', $bw);
    $y += 8;

    $pdf->rect($bx - 10, $y, $bw + 10, 30, $soft);
    $pdf->text($bx, $y + 20, 'Balance due', 12, true, $purple);
    $pdf->text($bx, $y + 20, format_inr($totals['due']), 13, true, $purple, 'R', $bw);
    $y += 44;

    if ($order['due_date'] && $totals['due'] > 0) {
        $pdf->text($bx, $y, 'Pay by ' . pdf_date($order['due_date']), 10, true, [180, 83, 9], 'R', $bw);
        $y += 14;
    }

    if ($totals['pending'] > 0) {
        $pdf->text($bx, $y, 'Awaiting confirmation: ' . format_inr($totals['pending']) . ' (not counted yet)', 8, false, $grey, 'R', $bw);
        $y += 14;
    }

    /* ---------- Payments ---------- */
    if (count($d['payments']) > 0) {
        $y += 12;
        $pdf->text($L, $y, 'PAYMENTS', 8, true, $grey);
        $y += 8;
        $pdf->line($L, $y, $R, $y);
        $y += 14;

        $methods  = ['upi' => 'UPI', 'bank_transfer' => 'Bank transfer', 'cash' => 'Cash', 'cheque' => 'Cheque', 'other' => 'Other'];
        $statuses = ['pending' => 'Awaiting confirmation', 'confirmed' => 'Confirmed', 'rejected' => 'Not received'];

        foreach ($d['payments'] as $p) {
            $label = ($p['type'] === 'advance' ? 'Advance' : 'Payment') . ' - ' . ($methods[$p['method']] ?? $p['method']);

            $pdf->text($L, $y, pdf_date($p['paid_on']), 10, false, $grey);
            $pdf->text($L + 90, $y, $label, 10, false, $dark);
            $pdf->text($L + 250, $y, $statuses[$p['status']] ?? $p['status'], 10, false, $grey);
            $pdf->text($L, $y, format_inr((float)$p['amount']), 10, true, $dark, 'R', $W);
            $y += 16;
        }
    }

    /* ---------- Footer ---------- */
    $pdf->line($L, 790, $R, 790);
    $pdf->text($L, 808, 'Thank you for your order!', 10, true, $purple, 'C', $W);
    $pdf->text($L, 822, 'This is a computer-generated invoice.', 8, false, $grey, 'C', $W);

    return $pdf->output();
}

function send_invoice_pdf(string $pdf, string $invoiceNo): void
{
    $safe = preg_replace('/[^A-Za-z0-9_-]/', '', $invoiceNo);

    header_remove('Content-Type');
    header('Content-Type: application/pdf');
    header('Content-Disposition: attachment; filename="Bill-' . $safe . '.pdf"');
    header('Content-Length: ' . strlen($pdf));
    header('Cache-Control: private, no-store');

    echo $pdf;
    exit;
}
