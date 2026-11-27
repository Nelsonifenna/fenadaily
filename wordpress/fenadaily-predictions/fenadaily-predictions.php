<?php
/**
 * Plugin Name: FenaDaily Predictions
 * Description: Adds a "Predictions" content type (single picks, accumulators, goals/BTTS/over-under picks, match analysis) with selections, odds, booking codes and result tracking. Content is exposed read-only through the REST API for the www.fenadaily.com Next.js frontend.
 * Version:     1.0.0
 * Author:      Fena Daily
 * Requires at least: 6.4
 * Requires PHP: 7.4
 * License:     GPL-2.0-or-later
 *
 * Install: WordPress admin → Plugins → Add New → Upload Plugin → choose
 * fenadaily-predictions.zip (a zip of this folder) → Activate.
 *
 * Design notes
 * ------------
 * - The content type is NOT publicly queryable on the CMS domain (no
 *   cms.fenadaily.com/prediction/... pages), so the only public URL for a
 *   prediction is https://www.fenadaily.com/predictions/<slug>. That keeps
 *   duplicate content and CMS URLs out of search engines and share links.
 * - The REST API only returns *published* predictions to anonymous
 *   requests (standard WordPress behaviour). Drafts, scheduled and private
 *   predictions never reach the public site.
 * - All structured fields are stored as protected (underscore-prefixed)
 *   post meta and exposed through a single read-only REST field "fd".
 *   Nothing can be written through the REST API by anonymous users.
 * - Every field is included in WordPress revisions (WP 6.4+), and every
 *   change to the overall result is appended to a status log, so a settled
 *   prediction's history is preserved.
 */

if (!defined('ABSPATH')) {
	exit;
}

const FDP_POST_TYPE = 'fd_prediction';
const FDP_VERSION   = '1.0.0';
const FDP_MAX_SELECTIONS = 40;

/** Kickoff times typed into the editor are interpreted in this timezone. */
if (!defined('FDP_TIMEZONE')) {
	define('FDP_TIMEZONE', 'Africa/Lagos');
}

/** Slugs the frontend uses for its own routes under /predictions. */
const FDP_RESERVED_SLUGS = array('results', 'singles', 'accumulators', 'archive', 'responsible-gambling', 'page', 'feed');

function fdp_types() {
	return array(
		'single'      => 'Single pick',
		'accumulator' => 'Accumulator',
		'goals'       => 'Goals prediction',
		'btts'        => 'Both Teams to Score',
		'over-under'  => 'Over/Under',
		'analysis'    => 'Match analysis',
	);
}

function fdp_acca_kinds() {
	return array(
		''          => '— None —',
		'daily'     => 'Daily accumulator',
		'weekend'   => 'Weekend accumulator',
		'high-odds' => 'High-odds accumulator',
		'short'     => 'Shorter accumulator',
	);
}

function fdp_outcomes() {
	return array(
		'pending'   => 'Pending',
		'won'       => 'Won',
		'lost'      => 'Lost',
		'void'      => 'Void',
		'postponed' => 'Postponed',
	);
}

function fdp_code_statuses() {
	return array(
		''            => 'Not verified (default)',
		'active'      => 'Active — I have checked it works',
		'expired'     => 'Expired',
		'unavailable' => 'Unavailable',
	);
}

/** Every meta key this plugin owns (used for revisions + REST). */
function fdp_meta_keys() {
	return array(
		'_fd_type', '_fd_acca_kind', '_fd_status', '_fd_featured', '_fd_selections',
		'_fd_total_odds', '_fd_stake', '_fd_confidence',
		'_fd_bookmaker', '_fd_bookmaker_url', '_fd_booking_code', '_fd_code_status', '_fd_code_expires',
		'_fd_risk_note', '_fd_result_note', '_fd_settled_at', '_fd_status_log',
	);
}

// ── Content type ─────────────────────────────────────────────────────────────

add_action('init', function () {
	register_post_type(FDP_POST_TYPE, array(
		'labels' => array(
			'name'               => 'Predictions',
			'singular_name'      => 'Prediction',
			'add_new'            => 'Add Prediction',
			'add_new_item'       => 'Add New Prediction',
			'edit_item'          => 'Edit Prediction',
			'new_item'           => 'New Prediction',
			'view_item'          => 'View Prediction',
			'search_items'       => 'Search Predictions',
			'not_found'          => 'No predictions found',
			'not_found_in_trash' => 'No predictions found in Trash',
			'all_items'          => 'All Predictions',
			'menu_name'          => 'Predictions',
		),
		'public'              => false,
		'publicly_queryable'  => false,
		'exclude_from_search' => true,
		'show_ui'             => true,
		'show_in_menu'        => true,
		'show_in_nav_menus'   => false,
		'show_in_admin_bar'   => true,
		'show_in_rest'        => true,
		'rest_base'           => 'predictions',
		'menu_position'       => 5,
		'menu_icon'           => 'dashicons-chart-line',
		'has_archive'         => false,
		'rewrite'             => false,
		'query_var'           => false,
		'supports'            => array('title', 'editor', 'excerpt', 'thumbnail', 'revisions', 'author'),
		'capability_type'     => 'post',
		'map_meta_cap'        => true,
	));
});

// Classic editor for this type only: the structured fields live in meta
// boxes, which are most reliable in the classic screen. Regular posts keep
// the block editor.
add_filter('use_block_editor_for_post_type', function ($use, $post_type) {
	return $post_type === FDP_POST_TYPE ? false : $use;
}, 10, 2);

// Avoid slugs that collide with the frontend's own /predictions/* routes.
add_filter('wp_unique_post_slug', function ($slug, $post_id, $post_status, $post_type) {
	if ($post_type === FDP_POST_TYPE && in_array($slug, FDP_RESERVED_SLUGS, true)) {
		return $slug . '-prediction';
	}
	return $slug;
}, 10, 4);

// Include every structured field in revisions (WordPress 6.4+), so edits
// after publication leave an audit trail under "Revisions".
add_filter('wp_post_revision_meta_keys', function ($keys, $post_type) {
	if ($post_type === FDP_POST_TYPE) {
		$keys = array_merge($keys, fdp_meta_keys());
	}
	return $keys;
}, 10, 2);

// ── Sanitizers ───────────────────────────────────────────────────────────────

/** Request values arrive as strings; anything else (arrays, objects) is rejected. */
function fdp_scalar($value) {
	return is_scalar($value) ? (string) $value : '';
}

function fdp_text($value, $max = 200) {
	$value = sanitize_text_field(wp_unslash(fdp_scalar($value)));
	return function_exists('mb_substr') ? mb_substr($value, 0, $max) : substr($value, 0, $max);
}

function fdp_choice($value, $choices, $default) {
	$value = fdp_scalar($value);
	return array_key_exists($value, $choices) ? $value : $default;
}

/** Decimal odds, 1.01–100000, as a normalized string ('' when absent/invalid). */
function fdp_odds($value) {
	$value = str_replace(',', '.', trim(fdp_scalar($value)));
	if ($value === '' || !is_numeric($value)) {
		return '';
	}
	$f = (float) $value;
	if ($f < 1.01 || $f > 100000) {
		return '';
	}
	return rtrim(rtrim(number_format($f, 2, '.', ''), '0'), '.');
}

function fdp_url($value) {
	$value = esc_url_raw(trim(wp_unslash(fdp_scalar($value))), array('https', 'http'));
	return $value ? $value : '';
}

/** The website URL receives the revalidate secret, so it must be HTTPS. */
function fdp_https_url($value) {
	$value = esc_url_raw(trim(wp_unslash(fdp_scalar($value))), array('https'));
	return $value ? untrailingslashit($value) : 'https://www.fenadaily.com';
}

function fdp_date($value) {
	$value = trim(fdp_scalar($value));
	if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $m)) {
		return '';
	}
	return checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? $value : '';
}

/** datetime-local value ("2026-11-28T15:00") in FDP_TIMEZONE → ISO 8601 with offset. */
function fdp_kickoff_to_iso($value) {
	$value = trim(fdp_scalar($value));
	// Only accept the datetime-local format; DateTime() would otherwise
	// accept free text such as "now" or "+1 week".
	if (!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/', $value)) {
		return '';
	}
	// "!" resets fields not in the format (otherwise seconds = current time).
	$dt = DateTime::createFromFormat(strlen($value) === 16 ? '!Y-m-d\TH:i' : '!Y-m-d\TH:i:s', $value, new DateTimeZone(FDP_TIMEZONE));
	return $dt ? $dt->format('c') : '';
}

/** ISO 8601 → datetime-local value in FDP_TIMEZONE (for the edit form). */
function fdp_iso_to_kickoff($iso) {
	if (!$iso) {
		return '';
	}
	try {
		$dt = new DateTime($iso);
		$dt->setTimezone(new DateTimeZone(FDP_TIMEZONE));
		return $dt->format('Y-m-d\TH:i');
	} catch (Exception $e) {
		return '';
	}
}

/** Booking codes: letters, digits, dash and underscore only. Case is kept as typed. */
function fdp_code($value) {
	return substr(preg_replace('/[^A-Za-z0-9_-]/', '', fdp_scalar($value)), 0, 40);
}

function fdp_get_selections($post_id) {
	$raw = get_post_meta($post_id, '_fd_selections', true);
	$decoded = $raw ? json_decode($raw, true) : array();
	return is_array($decoded) ? $decoded : array();
}

// ── Meta boxes ───────────────────────────────────────────────────────────────

add_action('add_meta_boxes_' . FDP_POST_TYPE, function () {
	add_meta_box('fdp_details', 'Prediction details', 'fdp_render_details_box', FDP_POST_TYPE, 'normal', 'high');
	add_meta_box('fdp_selections', 'Matches & selections', 'fdp_render_selections_box', FDP_POST_TYPE, 'normal', 'high');
	add_meta_box('fdp_booking', 'Booking code', 'fdp_render_booking_box', FDP_POST_TYPE, 'side', 'default');
	add_meta_box('fdp_result', 'Result', 'fdp_render_result_box', FDP_POST_TYPE, 'side', 'high');
});

function fdp_select($name, $choices, $current, $id = '') {
	$out = '<select name="' . esc_attr($name) . '"' . ($id ? ' id="' . esc_attr($id) . '"' : '') . '>';
	foreach ($choices as $value => $label) {
		$out .= '<option value="' . esc_attr($value) . '"' . selected($current, $value, false) . '>' . esc_html($label) . '</option>';
	}
	return $out . '</select>';
}

function fdp_render_details_box($post) {
	wp_nonce_field('fdp_save', 'fdp_nonce');
	$type       = get_post_meta($post->ID, '_fd_type', true) ?: 'accumulator';
	$acca_kind  = get_post_meta($post->ID, '_fd_acca_kind', true);
	$featured   = get_post_meta($post->ID, '_fd_featured', true);
	$total_odds = get_post_meta($post->ID, '_fd_total_odds', true);
	$stake      = get_post_meta($post->ID, '_fd_stake', true);
	$confidence = get_post_meta($post->ID, '_fd_confidence', true);
	$risk_note  = get_post_meta($post->ID, '_fd_risk_note', true);
	?>
	<p class="description">Write your analysis in the main editor above, and a one- or two-sentence summary in the <strong>Excerpt</strong> box (used for share previews and search results). Set a <strong>Featured image</strong> if you have one — otherwise a branded share image is generated automatically.</p>
	<table class="form-table" role="presentation">
		<tr>
			<th><label for="fdp_type">Prediction type</label></th>
			<td><?php echo fdp_select('fdp_type', fdp_types(), $type, 'fdp_type'); // phpcs:ignore ?></td>
		</tr>
		<tr>
			<th><label for="fdp_acca_kind">Accumulator kind</label></th>
			<td><?php echo fdp_select('fdp_acca_kind', fdp_acca_kinds(), $acca_kind, 'fdp_acca_kind'); // phpcs:ignore ?>
				<p class="description">Only used when the type is Accumulator.</p></td>
		</tr>
		<tr>
			<th>Featured</th>
			<td><label><input type="checkbox" name="fdp_featured" value="1" <?php checked($featured, '1'); ?>> Show as the featured prediction at the top of /predictions</label></td>
		</tr>
		<tr>
			<th><label for="fdp_total_odds">Total odds</label></th>
			<td><input type="text" inputmode="decimal" id="fdp_total_odds" name="fdp_total_odds" value="<?php echo esc_attr($total_odds); ?>" class="small-text" placeholder="e.g. 12.45">
				<p class="description">Optional. Leave empty and the site multiplies the selection odds for you (only when every selection has odds).</p></td>
		</tr>
		<tr>
			<th><label for="fdp_stake">Stake (units)</label></th>
			<td><input type="text" inputmode="decimal" id="fdp_stake" name="fdp_stake" value="<?php echo esc_attr($stake); ?>" class="small-text" placeholder="e.g. 1">
				<p class="description">Optional. Profit/ROI is only shown publicly when every settled prediction has both odds and a stake.</p></td>
		</tr>
		<tr>
			<th><label for="fdp_confidence">Confidence</label></th>
			<td><?php echo fdp_select('fdp_confidence', array('' => '— Not shown —', '1' => '1 / 5', '2' => '2 / 5', '3' => '3 / 5', '4' => '4 / 5', '5' => '5 / 5'), $confidence, 'fdp_confidence'); // phpcs:ignore ?>
				<p class="description">Optional. Shown with a note that it is your subjective opinion.</p></td>
		</tr>
		<tr>
			<th><label for="fdp_risk_note">Risk note</label></th>
			<td><textarea id="fdp_risk_note" name="fdp_risk_note" rows="2" class="large-text" placeholder="Optional — e.g. 'Key striker is a late fitness doubt.'"><?php echo esc_textarea($risk_note); ?></textarea></td>
		</tr>
	</table>
	<?php
}

function fdp_selection_row($i, $sel) {
	$sel = wp_parse_args($sel, array('home' => '', 'away' => '', 'competition' => '', 'kickoff' => '', 'market' => '', 'pick' => '', 'odds' => '', 'result' => '', 'status' => 'pending'));
	$n = 'fdp_sel[' . $i . ']';
	ob_start();
	?>
	<tr class="fdp-row">
		<td><input type="text" name="<?php echo esc_attr($n); ?>[home]" value="<?php echo esc_attr($sel['home']); ?>" placeholder="Home team" aria-label="Home team"><br>
			<input type="text" name="<?php echo esc_attr($n); ?>[away]" value="<?php echo esc_attr($sel['away']); ?>" placeholder="Away team" aria-label="Away team"></td>
		<td><input type="text" name="<?php echo esc_attr($n); ?>[competition]" value="<?php echo esc_attr($sel['competition']); ?>" placeholder="Competition" aria-label="Competition"><br>
			<input type="datetime-local" name="<?php echo esc_attr($n); ?>[kickoff]" value="<?php echo esc_attr(fdp_iso_to_kickoff($sel['kickoff'])); ?>" aria-label="Kickoff"></td>
		<td><input type="text" name="<?php echo esc_attr($n); ?>[market]" value="<?php echo esc_attr($sel['market']); ?>" placeholder="Market (e.g. Over/Under 2.5)" aria-label="Market"><br>
			<input type="text" name="<?php echo esc_attr($n); ?>[pick]" value="<?php echo esc_attr($sel['pick']); ?>" placeholder="Selection (e.g. Over 2.5)" aria-label="Selection"></td>
		<td><input type="text" inputmode="decimal" class="small-text" name="<?php echo esc_attr($n); ?>[odds]" value="<?php echo esc_attr($sel['odds']); ?>" placeholder="Odds" aria-label="Odds"></td>
		<td><input type="text" class="small-text" name="<?php echo esc_attr($n); ?>[result]" value="<?php echo esc_attr($sel['result']); ?>" placeholder="2-1" aria-label="Final score"><br>
			<?php echo fdp_select($n . '[status]', fdp_outcomes(), $sel['status']); // phpcs:ignore ?></td>
		<td><button type="button" class="button-link fdp-remove" aria-label="Remove this selection">Remove</button></td>
	</tr>
	<?php
	return ob_get_clean();
}

function fdp_render_selections_box($post) {
	$selections = fdp_get_selections($post->ID);
	if (empty($selections)) {
		$selections = array(array());
	}
	?>
	<p class="description">One row per match. Kickoff times are in <?php echo esc_html(FDP_TIMEZONE); ?> time. After the match, fill in the final score and set each row's result. Empty rows are ignored.</p>
	<style>
		#fdp-sel-table { width: 100%; border-collapse: collapse; }
		#fdp-sel-table th { text-align: left; font-weight: 600; padding: 6px 4px; }
		#fdp-sel-table td { vertical-align: top; padding: 6px 4px; border-top: 1px solid #e2e4e7; }
		#fdp-sel-table input[type=text], #fdp-sel-table input[type=datetime-local] { width: 100%; margin-bottom: 4px; }
		#fdp-sel-table input.small-text { width: 80px; }
	</style>
	<table id="fdp-sel-table">
		<thead><tr><th>Teams</th><th>Competition / kickoff</th><th>Market / selection</th><th>Odds</th><th>Score / result</th><th></th></tr></thead>
		<tbody>
			<?php foreach (array_values($selections) as $i => $sel) { echo fdp_selection_row($i, $sel); } // phpcs:ignore ?>
		</tbody>
	</table>
	<p><button type="button" class="button" id="fdp-add">+ Add match</button></p>
	<script type="text/html" id="fdp-row-template"><?php echo fdp_selection_row('__i__', array()); // phpcs:ignore ?></script>
	<script>
	(function () {
		var body = document.querySelector('#fdp-sel-table tbody');
		var tpl = document.getElementById('fdp-row-template').innerHTML;
		var next = body.querySelectorAll('tr').length + 1000;
		document.getElementById('fdp-add').addEventListener('click', function () {
			body.insertAdjacentHTML('beforeend', tpl.replace(/__i__/g, String(next++)));
		});
		body.addEventListener('click', function (e) {
			if (e.target.classList.contains('fdp-remove')) {
				var row = e.target.closest('tr');
				if (body.querySelectorAll('tr').length > 1) { row.remove(); }
				else { row.querySelectorAll('input').forEach(function (el) { el.value = ''; }); }
			}
		});
	})();
	</script>
	<?php
}

function fdp_render_booking_box($post) {
	$code     = get_post_meta($post->ID, '_fd_booking_code', true);
	$bookie   = get_post_meta($post->ID, '_fd_bookmaker', true);
	$url      = get_post_meta($post->ID, '_fd_bookmaker_url', true);
	$status   = get_post_meta($post->ID, '_fd_code_status', true);
	$expires  = get_post_meta($post->ID, '_fd_code_expires', true);
	?>
	<p><label for="fdp_booking_code"><strong>Booking code</strong></label><br>
		<input type="text" id="fdp_booking_code" name="fdp_booking_code" value="<?php echo esc_attr($code); ?>" class="widefat" autocomplete="off" spellcheck="false"></p>
	<p><label for="fdp_bookmaker"><strong>Bookmaker</strong></label><br>
		<input type="text" id="fdp_bookmaker" name="fdp_bookmaker" value="<?php echo esc_attr($bookie); ?>" class="widefat" placeholder="e.g. SportyBet"></p>
	<p><label for="fdp_bookmaker_url"><strong>Bookmaker URL</strong> (official site)</label><br>
		<input type="url" id="fdp_bookmaker_url" name="fdp_bookmaker_url" value="<?php echo esc_attr($url); ?>" class="widefat" placeholder="https://"></p>
	<p><label for="fdp_code_status"><strong>Code status</strong></label><br>
		<?php echo fdp_select('fdp_code_status', fdp_code_statuses(), $status, 'fdp_code_status'); // phpcs:ignore ?></p>
	<p><label for="fdp_code_expires"><strong>Expires on</strong> (if known)</label><br>
		<input type="date" id="fdp_code_expires" name="fdp_code_expires" value="<?php echo esc_attr($expires); ?>"></p>
	<p class="description">The code is shown as expired automatically after its expiry date or once the prediction is settled.</p>
	<?php
}

function fdp_render_result_box($post) {
	$status  = get_post_meta($post->ID, '_fd_status', true) ?: 'pending';
	$note    = get_post_meta($post->ID, '_fd_result_note', true);
	$settled = get_post_meta($post->ID, '_fd_settled_at', true);
	?>
	<p><label for="fdp_status"><strong>Overall result</strong></label><br>
		<?php echo fdp_select('fdp_status', fdp_outcomes(), $status, 'fdp_status'); // phpcs:ignore ?></p>
	<p class="description">Leave as Pending and the site works it out from the per-match results (any lost leg = lost). Set it explicitly to override.</p>
	<p><label for="fdp_result_note"><strong>Result note</strong></label><br>
		<textarea id="fdp_result_note" name="fdp_result_note" rows="3" class="widefat" placeholder="Optional — e.g. 'Lost on the final leg.'"><?php echo esc_textarea($note); ?></textarea></p>
	<?php if ($settled) : ?>
		<p class="description">First settled: <?php echo esc_html($settled); ?></p>
	<?php endif; ?>
	<p class="description">Settled predictions stay in the public results history. To keep the record honest, please don't delete losing predictions.</p>
	<?php
}

// ── Saving ───────────────────────────────────────────────────────────────────

add_action('save_post_' . FDP_POST_TYPE, function ($post_id, $post) {
	if (!isset($_POST['fdp_nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['fdp_nonce'])), 'fdp_save')) {
		return;
	}
	if ((defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) || wp_is_post_revision($post_id)) {
		return;
	}
	if (!current_user_can('edit_post', $post_id)) {
		return;
	}

	$p = $_POST; // phpcs:ignore WordPress.Security.NonceVerification -- verified above.

	update_post_meta($post_id, '_fd_type', fdp_choice($p['fdp_type'] ?? '', fdp_types(), 'accumulator'));
	update_post_meta($post_id, '_fd_acca_kind', fdp_choice($p['fdp_acca_kind'] ?? '', fdp_acca_kinds(), ''));
	update_post_meta($post_id, '_fd_featured', !empty($p['fdp_featured']) ? '1' : '');
	update_post_meta($post_id, '_fd_total_odds', fdp_odds($p['fdp_total_odds'] ?? ''));
	$stake = str_replace(',', '.', trim(fdp_scalar($p['fdp_stake'] ?? '')));
	update_post_meta($post_id, '_fd_stake', (is_numeric($stake) && (float) $stake > 0 && (float) $stake <= 1000) ? (string) (float) $stake : '');
	update_post_meta($post_id, '_fd_confidence', fdp_choice($p['fdp_confidence'] ?? '', array('' => '', '1' => '', '2' => '', '3' => '', '4' => '', '5' => ''), ''));
	update_post_meta($post_id, '_fd_risk_note', fdp_text($p['fdp_risk_note'] ?? '', 400));

	update_post_meta($post_id, '_fd_booking_code', fdp_code($p['fdp_booking_code'] ?? ''));
	update_post_meta($post_id, '_fd_bookmaker', fdp_text($p['fdp_bookmaker'] ?? '', 60));
	update_post_meta($post_id, '_fd_bookmaker_url', fdp_url($p['fdp_bookmaker_url'] ?? ''));
	update_post_meta($post_id, '_fd_code_status', fdp_choice($p['fdp_code_status'] ?? '', fdp_code_statuses(), ''));
	update_post_meta($post_id, '_fd_code_expires', fdp_date($p['fdp_code_expires'] ?? ''));

	// Selections
	$selections = array();
	$rows = isset($p['fdp_sel']) && is_array($p['fdp_sel']) ? $p['fdp_sel'] : array();
	foreach ($rows as $row) {
		if (!is_array($row) || count($selections) >= FDP_MAX_SELECTIONS) {
			continue;
		}
		$sel = array(
			'home'        => fdp_text($row['home'] ?? '', 80),
			'away'        => fdp_text($row['away'] ?? '', 80),
			'competition' => fdp_text($row['competition'] ?? '', 80),
			'kickoff'     => fdp_kickoff_to_iso($row['kickoff'] ?? ''),
			'market'      => fdp_text($row['market'] ?? '', 80),
			'pick'        => fdp_text($row['pick'] ?? '', 120),
			'odds'        => fdp_odds($row['odds'] ?? ''),
			'result'      => fdp_text($row['result'] ?? '', 20),
			'status'      => fdp_choice($row['status'] ?? '', fdp_outcomes(), 'pending'),
		);
		// A row needs at least a fixture or a selection to be meaningful.
		if ($sel['home'] === '' && $sel['away'] === '' && $sel['pick'] === '') {
			continue;
		}
		$selections[] = $sel;
	}
	update_post_meta($post_id, '_fd_selections', wp_json_encode($selections));

	// Overall result + audit log
	$old_status = get_post_meta($post_id, '_fd_status', true) ?: 'pending';
	$new_status = fdp_choice($p['fdp_status'] ?? '', fdp_outcomes(), 'pending');
	update_post_meta($post_id, '_fd_status', $new_status);
	update_post_meta($post_id, '_fd_result_note', fdp_text($p['fdp_result_note'] ?? '', 400));

	if ($old_status !== $new_status) {
		$log = json_decode((string) get_post_meta($post_id, '_fd_status_log', true), true);
		$log = is_array($log) ? $log : array();
		$log[] = array('from' => $old_status, 'to' => $new_status, 'at' => gmdate('c'));
		update_post_meta($post_id, '_fd_status_log', wp_json_encode(array_slice($log, -50)));
	}
	if (in_array($new_status, array('won', 'lost', 'void'), true) && !get_post_meta($post_id, '_fd_settled_at', true)) {
		update_post_meta($post_id, '_fd_settled_at', gmdate('c'));
	}
}, 10, 2);

// ── Read-only REST field ─────────────────────────────────────────────────────

// Password-protected predictions are not public: leave them out of REST
// listings for anyone who can't edit predictions.
add_filter('rest_' . FDP_POST_TYPE . '_query', function ($args) {
	if (!current_user_can('edit_posts')) {
		$args['has_password'] = false;
	}
	return $args;
});

// The endpoint is a data source for the website, which caches it itself.
// Stop LiteSpeed Cache from serving a stale copy after an edit/unpublish.
add_filter('rest_pre_dispatch', function ($result, $server, $request) {
	if (strpos($request->get_route(), '/wp/v2/predictions') === 0) {
		do_action('litespeed_control_set_nocache', 'FenaDaily predictions API');
	}
	return $result;
}, 10, 3);

add_action('rest_api_init', function () {
	register_rest_field(FDP_POST_TYPE, 'fd', array(
		'get_callback' => function ($obj) {
			$id  = (int) $obj['id'];
			$post = get_post($id);
			// Withhold selections and booking codes unless the prediction is a
			// plain published one (or the requester can edit it).
			if (!$post || (!current_user_can('edit_post', $id) && ($post->post_status !== 'publish' || $post->post_password !== ''))) {
				return null;
			}
			$log = json_decode((string) get_post_meta($id, '_fd_status_log', true), true);
			return array(
				'version'      => FDP_VERSION,
				'type'         => get_post_meta($id, '_fd_type', true) ?: 'accumulator',
				'acca_kind'    => get_post_meta($id, '_fd_acca_kind', true),
				'status'       => get_post_meta($id, '_fd_status', true) ?: 'pending',
				'featured'     => get_post_meta($id, '_fd_featured', true) === '1',
				'selections'   => fdp_get_selections($id),
				'total_odds'   => get_post_meta($id, '_fd_total_odds', true),
				'stake'        => get_post_meta($id, '_fd_stake', true),
				'confidence'   => get_post_meta($id, '_fd_confidence', true),
				'risk_note'    => get_post_meta($id, '_fd_risk_note', true),
				'result_note'  => get_post_meta($id, '_fd_result_note', true),
				'settled_at'   => get_post_meta($id, '_fd_settled_at', true),
				'status_log'   => is_array($log) ? $log : array(),
				'booking'      => array(
					'code'          => get_post_meta($id, '_fd_booking_code', true),
					'bookmaker'     => get_post_meta($id, '_fd_bookmaker', true),
					'bookmaker_url' => get_post_meta($id, '_fd_bookmaker_url', true),
					'status'        => get_post_meta($id, '_fd_code_status', true),
					'expires'       => get_post_meta($id, '_fd_code_expires', true),
				),
			);
		},
		'update_callback' => null,
		'schema'          => array('description' => 'FenaDaily prediction data (read-only).', 'type' => 'object', 'context' => array('view', 'edit'), 'readonly' => true),
	));
});

// Don't expose author accounts through this content type's REST responses
// (the frontend attributes predictions itself) — keeps usernames/emails of
// CMS users out of public JSON.
add_filter('rest_prepare_' . FDP_POST_TYPE, function ($response) {
	$data = $response->get_data();
	unset($data['author']);
	$response->set_data($data);
	$response->remove_link('author');
	return $response;
});

// ── Admin list columns ───────────────────────────────────────────────────────

add_filter('manage_' . FDP_POST_TYPE . '_posts_columns', function ($cols) {
	$new = array();
	foreach ($cols as $key => $label) {
		$new[$key] = $label;
		if ($key === 'title') {
			$new['fdp_type']   = 'Type';
			$new['fdp_count']  = 'Matches';
			$new['fdp_status'] = 'Result';
			$new['fdp_code']   = 'Booking code';
		}
	}
	return $new;
});

add_action('manage_' . FDP_POST_TYPE . '_posts_custom_column', function ($col, $post_id) {
	switch ($col) {
		case 'fdp_type':
			$types = fdp_types();
			$t = get_post_meta($post_id, '_fd_type', true);
			echo esc_html($types[$t] ?? '—');
			echo get_post_meta($post_id, '_fd_featured', true) === '1' ? ' ★' : '';
			break;
		case 'fdp_count':
			echo (int) count(fdp_get_selections($post_id));
			break;
		case 'fdp_status':
			$o = fdp_outcomes();
			$s = get_post_meta($post_id, '_fd_status', true) ?: 'pending';
			echo esc_html($o[$s] ?? $s);
			break;
		case 'fdp_code':
			$c = get_post_meta($post_id, '_fd_booking_code', true);
			echo $c ? '<code>' . esc_html($c) . '</code>' : '—';
			break;
	}
}, 10, 2);

// "View" links in the admin should open the real public page, never a CMS URL.
add_filter('post_row_actions', function ($actions, $post) {
	if ($post->post_type === FDP_POST_TYPE) {
		unset($actions['view']);
		if ($post->post_status === 'publish') {
			$actions['fdp_view'] = '<a href="' . esc_url(fdp_frontend_url() . '/predictions/' . $post->post_name) . '" target="_blank" rel="noopener">View on site</a>';
		}
	}
	return $actions;
}, 10, 2);

// ── Settings + on-demand revalidation ────────────────────────────────────────

function fdp_frontend_url() {
	$url = defined('FENADAILY_FRONTEND_URL') ? FENADAILY_FRONTEND_URL : get_option('fdp_frontend_url', 'https://www.fenadaily.com');
	$url = untrailingslashit($url ? $url : 'https://www.fenadaily.com');
	return strpos($url, 'https://') === 0 ? $url : 'https://www.fenadaily.com';
}

function fdp_revalidate_secret() {
	return defined('FENADAILY_REVALIDATE_SECRET') ? FENADAILY_REVALIDATE_SECRET : (string) get_option('fdp_revalidate_secret', '');
}

add_action('admin_menu', function () {
	add_submenu_page('edit.php?post_type=' . FDP_POST_TYPE, 'Prediction settings', 'Settings', 'manage_options', 'fdp-settings', 'fdp_render_settings');
});

add_action('admin_init', function () {
	register_setting('fdp_settings', 'fdp_frontend_url', array('type' => 'string', 'sanitize_callback' => 'fdp_https_url', 'default' => 'https://www.fenadaily.com'));
	register_setting('fdp_settings', 'fdp_revalidate_secret', array('type' => 'string', 'sanitize_callback' => function ($v) { return preg_replace('/[^A-Za-z0-9_-]/', '', (string) $v); }));
});

function fdp_render_settings() {
	if (!current_user_can('manage_options')) {
		return;
	}
	?>
	<div class="wrap">
		<h1>Prediction settings</h1>
		<p>When a prediction is published, updated, settled or unpublished, WordPress tells the website to refresh its pages immediately. Without this, changes still appear automatically within about 10 minutes.</p>
		<form method="post" action="options.php">
			<?php settings_fields('fdp_settings'); ?>
			<table class="form-table" role="presentation">
				<tr><th><label for="fdp_frontend_url">Website URL</label></th>
					<td><input type="url" class="regular-text" id="fdp_frontend_url" name="fdp_frontend_url" value="<?php echo esc_attr(get_option('fdp_frontend_url', 'https://www.fenadaily.com')); ?>" <?php disabled(defined('FENADAILY_FRONTEND_URL')); ?>></td></tr>
				<tr><th><label for="fdp_revalidate_secret">Revalidate secret</label></th>
					<td><input type="password" class="regular-text" id="fdp_revalidate_secret" name="fdp_revalidate_secret" value="<?php echo esc_attr(get_option('fdp_revalidate_secret', '')); ?>" autocomplete="off" <?php disabled(defined('FENADAILY_REVALIDATE_SECRET')); ?>>
						<p class="description">Same value as <code>REVALIDATE_SECRET</code> in Vercel. You can instead define <code>FENADAILY_REVALIDATE_SECRET</code> in wp-config.php.</p></td></tr>
			</table>
			<?php submit_button(); ?>
		</form>
	</div>
	<?php
}

function fdp_ping_frontend($post) {
	$secret = fdp_revalidate_secret();
	if (!$secret || !$post || $post->post_type !== FDP_POST_TYPE) {
		return;
	}
	wp_remote_post(fdp_frontend_url() . '/api/revalidate', array(
		'timeout'  => 5,
		'blocking' => false,
		'headers'  => array('Content-Type' => 'application/json', 'x-revalidate-secret' => $secret),
		'body'     => wp_json_encode(array('type' => 'prediction', 'slug' => preg_replace('/__trashed(-\d+)?$/', '', $post->post_name))),
	));
}

// Fires after the post AND its meta are saved (also for scheduled posts
// that go live via cron), so the frontend re-fetches complete data.
add_action('wp_after_insert_post', function ($post_id, $post) {
	if ($post && $post->post_type === FDP_POST_TYPE && $post->post_status === 'publish' && !wp_is_post_revision($post_id)) {
		fdp_ping_frontend($post);
	}
}, 10, 2);

// Unpublished / trashed → refresh so it disappears from listings.
add_action('transition_post_status', function ($new_status, $old_status, $post) {
	if ($post->post_type === FDP_POST_TYPE && $old_status === 'publish' && $new_status !== 'publish') {
		fdp_ping_frontend($post);
	}
}, 10, 3);

// Deleted permanently while still published (skipping the trash).
add_action('deleted_post', function ($post_id, $post) {
	if ($post && $post->post_type === FDP_POST_TYPE && $post->post_status === 'publish') {
		fdp_ping_frontend($post);
	}
}, 10, 2);
