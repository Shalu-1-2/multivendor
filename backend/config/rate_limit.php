<?php

/*
 * Login par galat password ki limit (brute-force se bachav).
 *   - Ek account par 15 minute me 5 galat koshish -> 15 minute tak roko
 *   - Ek IP se 15 minute me 30 galat koshish      -> 15 minute tak roko
 * Table "login_attempts" na bani ho to login band nahi hota (sirf limit kaam nahi karti).
 */

const RL_WINDOW_MINUTES  = 15;
const RL_MAX_PER_ACCOUNT = 5;
const RL_MAX_PER_IP      = 30;

function rl_ip(): string
{
    // X-Forwarded-For par bharosa nahi: koi bhi use badalkar limit tod sakta hai.
    // Server proxy ke peeche ho to proxy ka asli IP yahan set karwana hoga.
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'), 0, 45);
}

function rl_deny(int $waitSeconds): void
{
    $waitSeconds = max($waitSeconds, 1);
    $minutes     = (int)ceil($waitSeconds / 60);

    header('Retry-After: ' . $waitSeconds);

    json_response(429, [
        'success'     => false,
        'code'        => 'too_many_attempts',
        'message'     => 'Too many failed attempts. Please try again in ' . $minutes . ' minute' . ($minutes === 1 ? '' : 's') . '.',
        'retry_after' => $waitSeconds
    ]);
}

/** Login se pehle call karo. Limit paar ho gayi to 429 deke ruk jata hai. */
function rate_limit_check(mysqli $conn, string $scope, string $email): void
{
    $email   = substr($email, 0, 150);
    $ip      = rl_ip();
    $blocked = false;
    $wait    = 0;

    try {
        $limits = [
            ['email', $email, RL_MAX_PER_ACCOUNT],
            ['ip', $ip, RL_MAX_PER_IP],
        ];

        foreach ($limits as [$column, $value, $max]) {
            $stmt = $conn->prepare(
                "SELECT COUNT(*) AS c,
                        TIMESTAMPDIFF(SECOND, NOW(), MIN(attempted_at) + INTERVAL " . RL_WINDOW_MINUTES . " MINUTE) AS wait
                 FROM login_attempts
                 WHERE scope = ? AND $column = ?
                   AND attempted_at > (NOW() - INTERVAL " . RL_WINDOW_MINUTES . " MINUTE)"
            );
            $stmt->bind_param('ss', $scope, $value);
            $stmt->execute();
            $row = $stmt->get_result()->fetch_assoc();
            $stmt->close();

            if ((int)$row['c'] >= $max) {
                $blocked = true;
                $wait    = max($wait, (int)$row['wait']);
            }
        }
    } catch (Throwable $e) {
        error_log('Rate limit check failed (is the login_attempts table created?): ' . $e->getMessage());
        return;
    }

    if ($blocked) {
        rl_deny($wait);
    }
}

/** Galat password par call karo. */
function rate_limit_fail(mysqli $conn, string $scope, string $email): void
{
    try {
        $email = substr($email, 0, 150);
        $ip    = rl_ip();

        $stmt = $conn->prepare("INSERT INTO login_attempts (scope, email, ip) VALUES (?, ?, ?)");
        $stmt->bind_param('sss', $scope, $email, $ip);
        $stmt->execute();
        $stmt->close();

        // Kabhi-kabhi purane record saaf
        if (random_int(1, 20) === 1) {
            $conn->query("DELETE FROM login_attempts WHERE attempted_at < (NOW() - INTERVAL 1 DAY)");
        }
    } catch (Throwable $e) {
        error_log('Rate limit record failed: ' . $e->getMessage());
    }
}

/** Sahi login hone par us account ki ginti saaf. */
function rate_limit_clear(mysqli $conn, string $scope, string $email): void
{
    try {
        $email = substr($email, 0, 150);

        $stmt = $conn->prepare("DELETE FROM login_attempts WHERE scope = ? AND email = ?");
        $stmt->bind_param('ss', $scope, $email);
        $stmt->execute();
        $stmt->close();
    } catch (Throwable $e) {
        error_log('Rate limit clear failed: ' . $e->getMessage());
    }
}
