#!/usr/bin/env ruby
# frozen_string_literal: true

require 'webrick'
require 'json'
require 'securerandom'
require 'digest'
require 'openssl'
require 'base64'
require 'fileutils'
require 'time'
require 'zlib'
require 'stringio'

ROOT_DIR    = File.expand_path(__dir__)
PUBLIC_DIR  = File.join(ROOT_DIR, 'public')
DATA_DIR    = File.join(ROOT_DIR, 'data')
UPLOADS_DIR        = File.join(ROOT_DIR, 'uploads')
CLIENT_UPLOADS_DIR = File.join(UPLOADS_DIR, 'clients')
DB_PATH            = File.join(DATA_DIR, 'db.json')

FileUtils.mkdir_p(PUBLIC_DIR)
FileUtils.mkdir_p(DATA_DIR)
FileUtils.mkdir_p(UPLOADS_DIR)
FileUtils.mkdir_p(CLIENT_UPLOADS_DIR)

DB_MUTEX = Mutex.new

ALLOWED_PHOTO_EXTS = %w[.jpg .jpeg .png .webp .gif .avif].freeze
ALLOWED_VIDEO_EXTS = %w[.mp4 .mov .webm .m4v].freeze
ALLOWED_EXTS       = (ALLOWED_PHOTO_EXTS + ALLOWED_VIDEO_EXTS).freeze

def sha256_hex(str)
  Digest::SHA256.hexdigest(str.to_s)
end

def default_db
  default_pass = ENV['ADMIN_PASSWORD'] && !ENV['ADMIN_PASSWORD'].empty? ? ENV['ADMIN_PASSWORD'] : 'onefilm2026'
  {
    'settings' => {
      'brandName' => 'Oneclick.com',
      'tagline' => 'Freelance Photography & Cinematic Video Editing',
      'whatsappNumber' => '8840886358',
      'countryCode' => '91',
      'metaPixelId' => ENV['META_PIXEL_ID'].to_s,
      'ownerName' => 'Oneclick Studio',
      'city' => 'India (Available Worldwide)',
      'adminPasswordHash' => sha256_hex(default_pass),
      'sessionSecret' => SecureRandom.hex(32)
    },
    'workflow' => [
      {
        'step' => '01',
        'title' => 'Requirement & Budget Planning',
        'subtitle' => 'Tailored shoot roadmap',
        'description' => 'Share your work requirement, event date, budget, and location. We align on a custom shot-list and package via WhatsApp.'
      },
      {
        'step' => '02',
        'title' => 'Shoot Day Execution',
        'subtitle' => 'Candid + Cinematic capture',
        'description' => 'Every ritual and emotion is captured with natural lighting, 4K gimbal stabilization, and crisp prime portrait lenses.'
      },
      {
        'step' => '03',
        'title' => 'Color Grading & Editing',
        'subtitle' => 'Signature film look & reels',
        'description' => 'Photos receive high-end retouching while videos are crafted with emotional storytelling, licensed music, and beat-synced cuts.'
      },
      {
        'step' => '04',
        'title' => 'Fast Digital Delivery',
        'subtitle' => 'On-time gallery & reels',
        'description' => 'Express Instagram reels arrive in 24–48 hrs and full HD/4K films + photos are delivered cleanly via a private online gallery.'
      }
    ],
    'parts' => [
      {
        'id' => 'part1',
        'badge' => 'Part 01 / 03',
        'title' => 'Wedding & Ceremonies',
        'hindiTitle' => 'Complete Wedding Coverage',
        'description' => 'From Pre-Wedding and Ring Ceremony to Wedding Day and Post-Wedding storytelling.'
      },
      {
        'id' => 'part2',
        'badge' => 'Part 02 / 03',
        'title' => 'Photography & Film Styles',
        'hindiTitle' => 'Editorial & Cinema Craft',
        'description' => 'Classic Photoshoots, natural Candid storytelling, and 4K Cinematic Wedding Films.'
      },
      {
        'id' => 'part3',
        'badge' => 'Part 03 / 03',
        'title' => 'Reels, Car Delivery & Events',
        'hindiTitle' => 'Express Edits & Live Events',
        'description' => 'Trending Instagram Reels, showroom Car Delivery films, Birthdays, and Corporate Events.'
      }
    ],
    'services' => [
      {
        'id' => 'pre-wedding',
        'part' => 'part1',
        'name' => 'Pre-Wedding',
        'turnaround' => '5–7 Days Delivery',
        'description' => 'Outdoor or destination couple storytelling shoot with concept styling and cinematic edits.',
        'packages' => {
          'silver' => ['Half-Day Local Shoot', '25 Edited Photos + 1 Short Reel', '5% Off on Half Advance + 5% Early-Bird (3M)'],
          'gold' => ['Full-Day Concept Shoot', '50+ Retouched Photos + Teaser + 2 Reels', 'Free Save-the-Date Motion Invite + 7% Half-Advance Off'],
          'diamond' => ['Destination / Multi-Outfit + Drone', '80+ Signature Photos + 4K Film + 4 Reels', 'Free BTS Reel + 8% Half-Advance Off + VIP Priority']
        }
      },
      {
        'id' => 'wedding',
        'part' => 'part1',
        'name' => 'Wedding',
        'turnaround' => '15–20 Days Delivery',
        'description' => 'Click Wedding to choose from Silver, Gold, or Diamond complete wedding coverage packages.',
        'packages' => {
          'silver' => ['Traditional Photo + Video Coverage', 'All Main Rituals + Edited Gallery', '5% Off on Half Advance + 5% Early-Bird (3M)'],
          'gold' => ['Candid + Traditional + Cinematic Film', 'Couple Portraits + Teaser + 2 Reels', 'Free Family Portrait Frame Pack + 7% Half-Advance Off'],
          'diamond' => ['Full Cinema Crew + Drone + Candid Book', '4K Wedding Film + Next-Day Express Reels', 'Complimentary Haldi/Mehendi Reel + 8% Half-Advance Off']
        }
      },
      {
        'id' => 'post-wedding',
        'part' => 'part1',
        'name' => 'Post-Wedding',
        'turnaround' => '4–5 Days Delivery',
        'description' => 'Relaxed golden-hour couple portraits and romantic highlight films after wedding celebrations.',
        'packages' => {
          'silver' => ['2 Hr Couple Portrait Session', '20 Edited Photos + 1 Highlight Reel', '5% Off on Half Advance + 5% Early-Bird (3M)'],
          'gold' => ['Half-Day Golden Hour Shoot', '40+ Color-Graded Photos + Mini Film + 2 Reels', 'Free WhatsApp Status Pack + 7% Half-Advance Off'],
          'diamond' => ['Full-Day Location Shoot + Drone', '60+ Editorial Photos + 4K Film + 3 Reels', 'Complimentary Couple Poster Edits + 8% Half-Advance Off']
        }
      },
      {
        'id' => 'ring-ceremony',
        'part' => 'part1',
        'name' => 'Ring Ceremony',
        'turnaround' => '4–6 Days Delivery',
        'description' => 'Engagement ring exchange, couple entry, and joyful family celebration coverage.',
        'packages' => {
          'silver' => ['Stage & Ring Exchange Photos', 'Family Portraits + Digital Gallery', '5% Off on Half Advance + 5% Early-Bird (3M)'],
          'gold' => ['Candid + Traditional Coverage', 'Couple Entry + 1–2 Min Highlight Reel', 'Free 1 Express Entry Reel + 7% Half-Advance Off'],
          'diamond' => ['Candid + 4K Cinematic + Gimbal Crew', 'Full Film + 3 Express Reels', 'Priority 48-Hr Sneak Peek + 8% Half-Advance Off']
        }
      },
      {
        'id' => 'photography',
        'part' => 'part2',
        'name' => 'Photoshoot',
        'turnaround' => '3–5 Days Delivery',
        'description' => 'Crisp portrait, couple, fashion, and family photoshoots in studio or outdoor locations.',
        'packages' => {
          'silver' => ['1–2 Hr Outdoor / Studio Session', '15 Retouched Photos + Online Gallery', '5% Off on Half Advance + 5% Early-Bird (3M)'],
          'gold' => ['Half-Day Multi-Look Photoshoot', '35+ Color-Graded Photos + 1 BTS Reel', 'Free Extra Outfit Look + 7% Half-Advance Off'],
          'diamond' => ['Full-Day Creative Editorial + Lighting', '60+ Magazine Retouches + 2 Reels', 'Priority Skin-Tone Retouch + 8% Half-Advance Off']
        }
      },
      {
        'id' => 'candid',
        'part' => 'part2',
        'name' => 'Candid',
        'turnaround' => '5 Days Delivery',
        'description' => 'Unscripted laughter, natural emotions, and documentary-style storytelling frames.',
        'packages' => {
          'silver' => ['Single Candid Photographer', '50+ Candid Edits + Prime Lens', '5% Off on Half Advance + 5% Early-Bird (3M)'],
          'gold' => ['Extended Rituals Coverage', '100+ Signature Candid Frames', 'Free Couple Highlight Collage + 7% Half-Advance Off'],
          'diamond' => ['Dual Candid + Portrait Team', 'Full-Event Unscripted Gallery', 'Priority 48-Hr Sneak Peek + 8% Half-Advance Off']
        }
      },
      {
        'id' => 'cinematic',
        'part' => 'part2',
        'name' => 'Cinematic',
        'turnaround' => '10–14 Days Delivery',
        'description' => '4K gimbal stabilized cinematography, slow-motion sequences, and theater-grade color grading.',
        'packages' => {
          'silver' => ['1 Gimbal Cinematographer', '2–3 Min Highlight Film + Color Grade', '5% Off on Half Advance + 5% Early-Bird (3M)'],
          'gold' => ['4K Slow-Motion + Sound Bites', '4–6 Min Story Film + Teaser + 2 Reels', 'Free Audio Mastering + 7% Half-Advance Off'],
          'diamond' => ['Multi-Cam 4K Cinema + Drone', 'Full Feature Film + Trailer + 4 Reels', 'Master Cinema LUT + 8% Half-Advance Off']
        }
      },
      {
        'id' => 'reels',
        'part' => 'part3',
        'name' => 'Reels',
        'turnaround' => '24–48 Hrs Delivery',
        'description' => 'Trending 9:16 vertical Instagram Reels shooting and fast-paced beat-synced editing.',
        'packages' => {
          'silver' => ['Single Reel Shoot & Edit', 'Trending Audio Beat-Sync (48 Hr)', '5% Off on Half Advance + 5% Early-Bird (3M)'],
          'gold' => ['3 Reels Bundle (Shoot + Edit)', 'Dynamic Transitions (24 Hr Fast Cut)', 'Free Custom Cover Thumbnails + 7% Half-Advance Off'],
          'diamond' => ['Full Event Reel Creator Pack', '5+ Live / Same-Day 4K Reels', 'Free Raw Clips Backup + 8% Half-Advance Off']
        }
      },
      {
        'id' => 'car-delivery',
        'part' => 'part3',
        'name' => 'Car Delivery',
        'turnaround' => '24 Hrs Express Delivery',
        'description' => 'Luxury slow-motion showroom car delivery reels, unveiling shots, and family celebration edits.',
        'packages' => {
          'silver' => ['Showroom Unveiling Reel', 'Key Handover & Family Shots (24 Hr)', '5% Off on Half Advance + 5% Early-Bird (3M)'],
          'gold' => ['4K Gimbal + Interior Detail Shots', '2 Reels + Edited Delivery Photos', 'Free Family Welcome Reel + 7% Half-Advance Off'],
          'diamond' => ['Luxury Cinema + Rolling Road Shots', '3 Reels + 20 Edited Photos (Same Day)', 'Free Slow-Mo Key Reveal + 8% Half-Advance Off']
        }
      },
      {
        'id' => 'event-shoot',
        'part' => 'part3',
        'name' => 'Event Shoot',
        'turnaround' => '3–4 Days Delivery',
        'description' => 'Complete photo & highlight coverage for Birthdays, Anniversaries, Corporate & Private Events.',
        'packages' => {
          'silver' => ['Half-Day Photo Coverage', 'Decor & Stage Clicks + Gallery', '5% Off on Half Advance + 5% Early-Bird (3M)'],
          'gold' => ['Photo + Short Highlight Reel', 'Candid Guest Moments (48 Hr Pack)', 'Free Birthday/Event Story Reel + 7% Half-Advance Off'],
          'diamond' => ['Full-Day Photo + 4K Aftermovie', 'Multi-Reel Event Coverage', 'Priority Delivery + 8% Half-Advance Off']
        }
      }
    ],
    'portfolio' => [
      {
        'id' => 'sample-1',
        'title' => 'Royal Golden Hour Pre-Wedding',
        'part' => 'part1',
        'category' => 'pre-wedding',
        'mediaType' => 'photo',
        'url' => '/samples/prewedding-sample.svg',
        'caption' => 'Sample showcase — Replace or add your own shoots from Owner Admin Panel.',
        'isSample' => true,
        'createdAt' => Time.now.utc.iso8601
      },
      {
        'id' => 'sample-2',
        'title' => 'Candid Emotions & Cinematic Frames',
        'part' => 'part2',
        'category' => 'candid',
        'mediaType' => 'photo',
        'url' => '/samples/candid-sample.svg',
        'caption' => 'Sample showcase — Upload your real wedding & candid photos anytime.',
        'isSample' => true,
        'createdAt' => Time.now.utc.iso8601
      },
      {
        'id' => 'sample-3',
        'title' => 'Beat-Synced Reels & Event Highlights',
        'part' => 'part3',
        'category' => 'reels',
        'mediaType' => 'photo',
        'url' => '/samples/reels-sample.svg',
        'caption' => 'Sample showcase — Upload MP4 videos & reels directly as owner.',
        'isSample' => true,
        'createdAt' => Time.now.utc.iso8601
      }
    ],
    'inquiries' => []
  }
end

def load_db
  DB_MUTEX.synchronize do
    unless File.exist?(DB_PATH)
      data = default_db
      File.write(DB_PATH, JSON.pretty_generate(data))
      return data
    end
    JSON.parse(File.read(DB_PATH, encoding: 'UTF-8'))
  end
end

def save_db(data)
  DB_MUTEX.synchronize do
    tmp_path = "#{DB_PATH}.tmp"
    File.write(tmp_path, JSON.pretty_generate(data))
    File.rename(tmp_path, DB_PATH)
  end
end

def normalize_mobile(raw)
  digits = raw.to_s.gsub(/\D/, '')
  digits = digits[-10, 10] if digits.length > 10
  digits
end

def valid_mobile?(digits)
  digits.is_a?(String) && digits.match?(/\A\d{10}\z/)
end

def sign_token(payload_hash, secret)
  payload_json = JSON.generate(payload_hash)
  encoded      = Base64.urlsafe_encode64(payload_json, padding: false)
  sig          = OpenSSL::HMAC.hexdigest('SHA256', secret, encoded)
  "#{encoded}.#{sig}"
end

def verify_token(token, secret)
  return nil if token.nil? || token.empty?
  parts = token.to_s.split('.', 2)
  return nil unless parts.length == 2
  encoded, sig = parts
  expected_sig = OpenSSL::HMAC.hexdigest('SHA256', secret, encoded)
  return nil unless Rack_secure_compare(sig, expected_sig)
  payload = JSON.parse(Base64.urlsafe_decode64(encoded))
  return nil if payload['exp'].to_i < Time.now.to_i
  payload
rescue StandardError
  nil
end

def Rack_secure_compare(a, b)
  return false unless a.bytesize == b.bytesize
  l = a.unpack('C*')
  r = b.unpack('C*')
  res = 0
  l.zip(r) { |x, y| res |= x ^ y }
  res.zero?
end

def extract_bearer_token(req)
  auth = req['Authorization'] || req['authorization'] || ''
  return auth.sub(/\ABearer\s+/i, '').strip if auth.match?(/\ABearer\s+/i)
  nil
end

def json_response(res, status, data)
  res.status = status
  res['Content-Type'] = 'application/json; charset=utf-8'
  res['Cache-Control'] = 'no-store'
  res.body = JSON.generate(data)
end

def parse_json_body(req)
  body = req.body.to_s
  return {} if body.strip.empty?
  JSON.parse(body)
rescue JSON::ParserError
  nil
end

def build_whatsapp_url(number, country_code, text)
  clean = number.to_s.gsub(/\D/, '')
  full = clean.length == 10 ? "#{country_code}#{clean}" : clean
  encoded = URI.encode_www_form_component(text.to_s)
  "https://wa.me/#{full}?text=#{encoded}"
end

def sanitize_filename(name)
  base = File.basename(name.to_s)
  base.gsub(/[^a-zA-Z0-9._-]/, '_')[0, 80]
end

def google_direct_download_url(raw_url)
  url = raw_url.to_s.strip
  return '' if url.empty?
  if url =~ %r{https?://drive\.google\.com/file/d/([^/?#]+)}i
    return "https://drive.google.com/uc?export=download&id=#{Regexp.last_match(1)}"
  end
  if url =~ %r{https?://drive\.google\.com/open\?id=([^&#]+)}i
    return "https://drive.google.com/uc?export=download&id=#{Regexp.last_match(1)}"
  end
  url
end

def client_albums_for(db, mobile)
  (db['clientAlbums'] || []).select { |a| a['clientMobile'] == mobile }.reverse
end

def send_body_with_gzip(req, res, bytes, compressible)
  if compressible && req['Accept-Encoding'].to_s.include?('gzip') && bytes.bytesize > 512
    io = StringIO.new
    gz = Zlib::GzipWriter.new(io)
    gz.write(bytes)
    gz.close
    compressed = io.string
    res['Content-Encoding'] = 'gzip'
    res['Vary'] = 'Accept-Encoding'
    res['Content-Length'] = compressed.bytesize.to_s
    res.body = compressed
  else
    res['Content-Length'] = bytes.bytesize.to_s
    res.body = bytes
  end
end

def serve_static_file(req, res, base_dir, rel_path)
  clean = rel_path.to_s.sub(%r{\A/+}, '')
  clean = 'index.html' if clean.empty?
  full_path = File.expand_path(clean, base_dir)
  base_expanded = File.expand_path(base_dir)
  unless full_path == base_expanded || full_path.start_with?(base_expanded + File::SEPARATOR)
    res.status = 403
    res.body = 'Forbidden'
    return
  end
  full_path = File.join(full_path, 'index.html') if File.directory?(full_path)
  unless File.file?(full_path)
    res.status = 404
    res.body = 'Not Found'
    return
  end

  ext = File.extname(full_path).delete('.').downcase
  mime = WEBrick::HTTPUtils::DefaultMimeTypes[ext] || 'application/octet-stream'
  text_asset = %w[html css js svg json txt webmanifest].include?(ext)
  mime = "#{mime}; charset=utf-8" if %w[html css js svg json txt].include?(ext)
  size = File.size(full_path)
  res['Content-Type'] = mime
  if %w[svg].include?(ext) || (%w[css js].include?(ext) && req.query_string.to_s.include?('v='))
    res['Cache-Control'] = 'public, max-age=86400'
  elsif %w[html css js webmanifest].include?(ext)
    res['Cache-Control'] = 'no-cache, must-revalidate'
  end
  res['Accept-Ranges'] = 'bytes'

  range = req['Range']
  if range && range =~ /\Abytes=(\d*)-(\d*)\z/
    start_pos = Regexp.last_match(1).empty? ? 0 : Regexp.last_match(1).to_i
    end_pos   = Regexp.last_match(2).empty? ? size - 1 : [Regexp.last_match(2).to_i, size - 1].min
    if start_pos <= end_pos && start_pos < size
      len = end_pos - start_pos + 1
      res.status = 206
      res['Content-Range'] = "bytes #{start_pos}-#{end_pos}/#{size}"
      res['Content-Length'] = len.to_s
      res.body = File.open(full_path, 'rb') { |f| f.seek(start_pos); f.read(len) }
      return
    end
  end

  res.status = 200
  send_body_with_gzip(req, res, File.binread(full_path), text_asset)
end

port = Integer(ENV['PORT'] || 8080)
server = WEBrick::HTTPServer.new(
  Port: port,
  BindAddress: '0.0.0.0',
  AccessLog: [],
  Logger: WEBrick::Log.new($stdout, WEBrick::Log::INFO)
)

server.mount_proc('/health') do |_req, res|
  res.status = 200
  res['Content-Type'] = 'application/json; charset=utf-8'
  res.body = '{"ok":true}'
end

# Serve static frontend without sendfile
server.mount_proc('/') do |req, res|
  serve_static_file(req, res, PUBLIC_DIR, req.path)
end

# Serve uploaded photos & videos with Range support without sendfile
server.mount_proc('/uploads') do |req, res|
  rel = req.path.sub(%r{\A/uploads/?}, '')
  serve_static_file(req, res, UPLOADS_DIR, rel)
end

class ApiServlet < WEBrick::HTTPServlet::AbstractServlet
  def initialize(server, handler)
    super(server)
    @handler = handler
  end

  def service(req, res)
    @handler.call(req, res)
  end
end

# API Router (supports GET, POST, PUT, PATCH, DELETE)
api_handler = proc do |req, res|
  path = req.path.sub(%r{\A/api}, '')
  path = '/' if path.empty?
  method = req.request_method

  db = load_db
  settings = db['settings']

  begin
    # 1. Public bootstrap data (never exposes inquiries or adminPasswordHash)
    if method == 'GET' && path == '/bootstrap'
      public_settings = {
        'brandName' => settings['brandName'],
        'tagline' => settings['tagline'],
        'whatsappNumber' => settings['whatsappNumber'],
        'countryCode' => settings['countryCode'],
        'metaPixelId' => settings['metaPixelId'],
        'ownerName' => settings['ownerName'],
        'city' => settings['city']
      }
      public_services = db['services'].map { |s| s.reject { |k, _| %w[price unit].include?(k) } }
      json_response(res, 200, {
        'settings' => public_settings,
        'workflow' => db['workflow'],
        'parts' => db['parts'],
        'services' => public_services,
        'portfolio' => db['portfolio'].reverse
      })

    # 2. Client Register (Name + Mobile Number)
    elsif method == 'POST' && path == '/client/register'
      body = parse_json_body(req)
      if body.nil?
        json_response(res, 400, { 'error' => 'Invalid JSON' })
      else
        mobile = normalize_mobile(body['mobile'])
        name   = body['name'].to_s.strip
        unless valid_mobile?(mobile)
          json_response(res, 400, { 'error' => 'Please enter a valid 10-digit mobile number.' })
          next
        end
        db['clients'] ||= []
        existing = db['clients'].find { |c| c['mobile'] == mobile }
        if existing
          existing['name'] = name unless name.empty?
        else
          existing = {
            'id' => "CLI-#{SecureRandom.hex(3).upcase}",
            'name' => name.empty? ? "Client #{mobile[-4, 4]}" : name,
            'mobile' => mobile,
            'createdAt' => Time.now.utc.iso8601
          }
          db['clients'] << existing
        end
        save_db(db)
        token = sign_token({ 'role' => 'client', 'mobile' => mobile, 'exp' => Time.now.to_i + 86_400 * 30 }, settings['sessionSecret'])
        client_inquiries = db['inquiries'].select { |inq| inq['mobile'] == mobile }.reverse
        json_response(res, 200, {
          'token' => token,
          'mobile' => mobile,
          'name' => existing['name'],
          'inquiries' => client_inquiries,
          'clientAlbums' => client_albums_for(db, mobile)
        })
      end

    # 2b. Client Login using ONLY Mobile Number
    elsif method == 'POST' && path == '/client/login'
      body = parse_json_body(req)
      if body.nil?
        json_response(res, 400, { 'error' => 'Invalid JSON' })
      else
        mobile = normalize_mobile(body['mobile'])
        unless valid_mobile?(mobile)
          json_response(res, 400, { 'error' => 'Please enter a valid 10-digit mobile number.' })
          next
        end
        db['clients'] ||= []
        client_rec = db['clients'].find { |c| c['mobile'] == mobile }
        token = sign_token({ 'role' => 'client', 'mobile' => mobile, 'exp' => Time.now.to_i + 86_400 * 30 }, settings['sessionSecret'])
        client_inquiries = db['inquiries'].select { |inq| inq['mobile'] == mobile }.reverse
        json_response(res, 200, {
          'token' => token,
          'mobile' => mobile,
          'name' => client_rec ? client_rec['name'] : '',
          'inquiries' => client_inquiries,
          'clientAlbums' => client_albums_for(db, mobile)
        })
      end

    # 3. Client get own inquiries & delivered photos (with client token)
    elsif method == 'GET' && path == '/client/inquiries'
      payload = verify_token(extract_bearer_token(req), settings['sessionSecret'])
      if payload.nil? || payload['role'] != 'client'
        json_response(res, 401, { 'error' => 'Client login required' })
      else
        mobile = payload['mobile']
        db['clients'] ||= []
        client_rec = db['clients'].find { |c| c['mobile'] == mobile }
        client_inquiries = db['inquiries'].select { |inq| inq['mobile'] == mobile }.reverse
        json_response(res, 200, {
          'mobile' => mobile,
          'name' => client_rec ? client_rec['name'] : '',
          'inquiries' => client_inquiries,
          'clientAlbums' => client_albums_for(db, mobile)
        })
      end

    # 3b. Client 1-click photo file download (token via query param or Bearer)
    elsif method == 'GET' && path =~ %r{\A/client/photos/([^/]+)/download\z}
      photo_id = Regexp.last_match(1)
      tok = req.query['token'].to_s.strip
      tok = extract_bearer_token(req) if tok.empty?
      payload = verify_token(tok, settings['sessionSecret'])
      if payload.nil? || payload['role'] != 'client'
        res.status = 401
        res.body = 'Unauthorized'
        next
      end
      mobile = payload['mobile']
      found_photo = nil
      (db['clientAlbums'] || []).each do |alb|
        next unless alb['clientMobile'] == mobile
        p_item = (alb['photos'] || []).find { |p| p['id'] == photo_id }
        if p_item
          found_photo = p_item
          break
        end
      end
      if found_photo.nil? || !found_photo['url'].to_s.start_with?('/uploads/clients/')
        res.status = 404
        res.body = 'Photo not found'
        next
      end
      file_path = File.join(CLIENT_UPLOADS_DIR, File.basename(found_photo['url']))
      unless File.file?(file_path)
        res.status = 404
        res.body = 'File missing'
        next
      end
      ext = File.extname(file_path).delete('.').downcase
      mime = WEBrick::HTTPUtils::DefaultMimeTypes[ext] || 'application/octet-stream'
      dl_name = sanitize_filename(found_photo['filename'] || File.basename(file_path))
      bytes = File.binread(file_path)
      res.status = 200
      res['Content-Type'] = mime
      res['Content-Disposition'] = "attachment; filename=\"#{dl_name}\""
      res['Content-Length'] = bytes.bytesize.to_s
      res.body = bytes

    # 4. Submit Client Inquiry / Booking Form
    elsif method == 'POST' && path == '/inquiries'
      body = parse_json_body(req)
      if body.nil?
        json_response(res, 400, { 'error' => 'Invalid JSON' })
        next
      end

      mobile = normalize_mobile(body['mobile'])
      unless valid_mobile?(mobile)
        json_response(res, 400, { 'error' => 'A valid 10-digit mobile number is required.' })
        next
      end

      services = Array(body['services']).map(&:to_s).reject(&:empty?)
      if services.empty?
        json_response(res, 400, { 'error' => 'Please select at least one work/service.' })
        next
      end

      budget     = body['budget'].to_s.strip
      event_day  = body['eventDay'].to_s.strip
      event_mon  = body['eventMonth'].to_s.strip
      event_yr   = body['eventYear'].to_s.strip
      date       = body['eventDate'].to_s.strip
      if date.empty? && (!event_mon.empty? || !event_yr.empty?)
        date = [event_day, event_mon, event_yr].reject(&:empty?).join(' ')
      end
      location   = body['location'].to_s.strip
      name       = body['name'].to_s.strip
      notes      = body['notes'].to_s.strip

      if budget.empty? || date.empty? || location.empty?
        json_response(res, 400, { 'error' => 'Date (Month/Year), Budget, and Location are all required.' })
        next
      end

      inquiry = {
        'id' => "INQ-#{Time.now.strftime('%y%m%d')}-#{SecureRandom.hex(2).upcase}",
        'name' => name.empty? ? "Client #{mobile[-4, 4]}" : name,
        'mobile' => mobile,
        'services' => services,
        'budget' => budget,
        'eventDay' => event_day,
        'eventMonth' => event_mon,
        'eventYear' => event_yr,
        'eventDate' => date,
        'location' => location,
        'notes' => notes,
        'utm' => body['utm'].is_a?(Hash) ? body['utm'] : {},
        'status' => 'New',
        'isRead' => false,
        'replies' => [],
        'createdAt' => Time.now.utc.iso8601
      }

      db['inquiries'] << inquiry
      save_db(db)

      client_token = sign_token({ 'role' => 'client', 'mobile' => mobile, 'exp' => Time.now.to_i + 86_400 * 30 }, settings['sessionSecret'])
      wa_text = "Namaste Oneclick.com! I submitted an inquiry (#{inquiry['id']}).\n" \
                "Name: #{inquiry['name']}\n" \
                "Mobile: #{mobile}\n" \
                "Work: #{services.join(', ')}\n" \
                "Date: #{date}\n" \
                "Budget: #{budget}\n" \
                "Location: #{location}"
      wa_url = build_whatsapp_url(settings['whatsappNumber'], settings['countryCode'], wa_text)

      json_response(res, 201, {
        'inquiry' => inquiry,
        'clientToken' => client_token,
        'whatsappUrl' => wa_url
      })

    # 5. Owner Admin Login
    elsif method == 'POST' && path == '/admin/login'
      body = parse_json_body(req)
      if body.nil?
        json_response(res, 400, { 'error' => 'Invalid JSON' })
        next
      end
      password = body['password'].to_s
      if Rack_secure_compare(sha256_hex(password), settings['adminPasswordHash'])
        token = sign_token({ 'role' => 'admin', 'exp' => Time.now.to_i + 86_400 * 7 }, settings['sessionSecret'])
        json_response(res, 200, { 'token' => token })
      else
        json_response(res, 401, { 'error' => 'Incorrect Owner Password. Please try again.' })
      end

    # All /admin/* routes below require valid Admin Bearer token
    elsif path.start_with?('/admin')
      payload = verify_token(extract_bearer_token(req), settings['sessionSecret'])
      if payload.nil? || payload['role'] != 'admin'
        json_response(res, 401, { 'error' => 'Owner authentication required.' })
        next
      end

      if method == 'GET' && path == '/admin/dashboard'
        safe_settings = settings.reject { |k, _| %w[adminPasswordHash sessionSecret].include?(k) }
        unread_count = db['inquiries'].count { |i| i['isRead'] == false }
        json_response(res, 200, {
          'settings' => safe_settings,
          'inquiries' => db['inquiries'].reverse,
          'unreadCount' => unread_count,
          'portfolio' => db['portfolio'].reverse,
          'clients' => (db['clients'] || []).reverse,
          'clientAlbums' => (db['clientAlbums'] || []).reverse,
          'services' => db['services'],
          'parts' => db['parts']
        })

      # Owner-only Upload Photos for a Specific Client Mobile Number (+ Optional Google Link)
      elsif method == 'POST' && path == '/admin/client-photos'
        content_type = req['Content-Type'].to_s
        client_mobile = ''
        client_name   = ''
        album_title   = ''
        google_link   = ''
        uploaded_photos = []

        if content_type.include?('multipart/form-data')
          query = req.query
          client_mobile = normalize_mobile(query['clientMobile'])
          client_name   = query['clientName'].to_s.strip
          album_title   = query['albumTitle'].to_s.strip
          google_link   = query['googleLink'].to_s.strip
          file_count    = [query['fileCount'].to_i, 30].min

          file_count.times do |idx|
            f_field = query["file_#{idx}"]
            next unless f_field && f_field.respond_to?(:filename) && !f_field.filename.to_s.empty?
            orig_name = sanitize_filename(f_field.filename)
            ext = File.extname(orig_name).downcase
            unless ALLOWED_PHOTO_EXTS.include?(ext)
              json_response(res, 400, { 'error' => "Unsupported photo format (#{ext}). Allowed: JPG, PNG, WEBP, GIF." })
              next
            end
            stored_name = "#{Time.now.to_i}-#{SecureRandom.hex(4)}-#{orig_name}"
            dest_path = File.join(CLIENT_UPLOADS_DIR, stored_name)
            File.binwrite(dest_path, f_field.to_s)
            uploaded_photos << {
              'id' => "CPH-#{SecureRandom.hex(4).upcase}",
              'filename' => orig_name,
              'url' => "/uploads/clients/#{stored_name}"
            }
          end
          next if res.status == 400
        else
          body = parse_json_body(req)
          if body.nil?
            json_response(res, 400, { 'error' => 'Invalid upload payload' })
            next
          end
          client_mobile = normalize_mobile(body['clientMobile'])
          client_name   = body['clientName'].to_s.strip
          album_title   = body['albumTitle'].to_s.strip
          google_link   = body['googleLink'].to_s.strip
        end

        unless valid_mobile?(client_mobile)
          json_response(res, 400, { 'error' => 'Please enter a valid 10-digit client mobile number.' })
          next
        end

        direct_google = google_direct_download_url(google_link)
        if uploaded_photos.empty? && direct_google.empty?
          json_response(res, 400, { 'error' => 'Please upload at least one photo or paste a Google Drive / Google Photos link.' })
          next
        end

        db['clientAlbums'] ||= []
        album = {
          'id' => "ALB-#{Time.now.strftime('%y%m%d')}-#{SecureRandom.hex(2).upcase}",
          'clientMobile' => client_mobile,
          'clientName' => client_name.empty? ? "Client #{client_mobile[-4, 4]}" : client_name,
          'albumTitle' => album_title.empty? ? 'Your Shoot Photos' : album_title,
          'googleLink' => direct_google,
          'googleOriginalLink' => google_link,
          'photos' => uploaded_photos,
          'createdAt' => Time.now.utc.iso8601
        }
        db['clientAlbums'] << album

        db['clients'] ||= []
        unless db['clients'].any? { |c| c['mobile'] == client_mobile }
          db['clients'] << {
            'id' => "CLI-#{SecureRandom.hex(3).upcase}",
            'name' => album['clientName'],
            'mobile' => client_mobile,
            'createdAt' => Time.now.utc.iso8601
          }
        end

        save_db(db)
        json_response(res, 201, { 'album' => album })

      elsif method == 'DELETE' && path =~ %r{\A/admin/client-photos/([^/]+)\z}
        album_id = Regexp.last_match(1)
        db['clientAlbums'] ||= []
        album = db['clientAlbums'].find { |a| a['id'] == album_id }
        if album.nil?
          json_response(res, 404, { 'error' => 'Client album not found' })
          next
        end
        (album['photos'] || []).each do |p_item|
          next unless p_item['url'].to_s.start_with?('/uploads/clients/')
          file_path = File.join(CLIENT_UPLOADS_DIR, File.basename(p_item['url']))
          File.delete(file_path) if File.exist?(file_path)
        end
        db['clientAlbums'].reject! { |a| a['id'] == album_id }
        save_db(db)
        json_response(res, 200, { 'deleted' => album_id })

      elsif method == 'GET' && path == '/admin/inbox-summary'
        unread = db['inquiries'].select { |i| i['isRead'] == false }
        json_response(res, 200, {
          'unreadCount' => unread.length,
          'totalCount' => db['inquiries'].length,
          'latestInquiry' => db['inquiries'].last
        })

      elsif method == 'POST' && path == '/admin/inquiries/mark-all-read'
        db['inquiries'].each { |i| i['isRead'] = true }
        save_db(db)
        json_response(res, 200, { 'unreadCount' => 0 })

      elsif method == 'POST' && path =~ %r{\A/admin/inquiries/([^/]+)/reply\z}
        inq_id = Regexp.last_match(1)
        body = parse_json_body(req)
        if body.nil?
          json_response(res, 400, { 'error' => 'Invalid JSON' })
          next
        end
        inquiry = db['inquiries'].find { |i| i['id'] == inq_id }
        if inquiry.nil?
          json_response(res, 404, { 'error' => 'Inquiry not found' })
          next
        end
        msg = body['message'].to_s.strip
        status = body['status'].to_s.strip
        unless msg.empty?
          inquiry['replies'] ||= []
          inquiry['replies'] << {
            'id' => SecureRandom.hex(4),
            'sender' => 'owner',
            'message' => msg,
            'createdAt' => Time.now.utc.iso8601
          }
        end
        inquiry['status'] = status unless status.empty?
        inquiry['isRead'] = true
        save_db(db)
        json_response(res, 200, { 'inquiry' => inquiry })

      elsif method == 'PATCH' && path =~ %r{\A/admin/inquiries/([^/]+)\z}
        inq_id = Regexp.last_match(1)
        body = parse_json_body(req)
        inquiry = db['inquiries'].find { |i| i['id'] == inq_id }
        if inquiry.nil?
          json_response(res, 404, { 'error' => 'Inquiry not found' })
          next
        end
        inquiry['status'] = body['status'].to_s.strip if body && body['status']
        inquiry['isRead'] = !!body['isRead'] if body && body.key?('isRead')
        save_db(db)
        json_response(res, 200, { 'inquiry' => inquiry })

      elsif method == 'DELETE' && path =~ %r{\A/admin/inquiries/([^/]+)\z}
        inq_id = Regexp.last_match(1)
        before = db['inquiries'].length
        db['inquiries'].reject! { |i| i['id'] == inq_id }
        if db['inquiries'].length == before
          json_response(res, 404, { 'error' => 'Inquiry not found' })
        else
          save_db(db)
          json_response(res, 200, { 'deleted' => inq_id })
        end

      # Owner-only Photo & Video Upload (multipart/form-data OR JSON with externalUrl)
      elsif method == 'POST' && path == '/admin/upload'
        content_type = req['Content-Type'].to_s
        title       = ''
        part        = 'part1'
        category    = 'pre-wedding'
        media_type  = 'photo'
        caption     = ''
        external_url = ''
        saved_url   = ''

        if content_type.include?('multipart/form-data')
          query = req.query
          title        = query['title'].to_s.strip
          part         = query['part'].to_s.strip
          category     = query['category'].to_s.strip
          media_type   = query['mediaType'].to_s.strip
          caption      = query['caption'].to_s.strip
          external_url = query['externalUrl'].to_s.strip
          file_field   = query['file']

          if file_field && file_field.respond_to?(:filename) && !file_field.filename.to_s.empty?
            orig_name = sanitize_filename(file_field.filename)
            ext = File.extname(orig_name).downcase
            unless ALLOWED_EXTS.include?(ext)
              json_response(res, 400, { 'error' => "Unsupported file format (#{ext}). Allowed: JPG, PNG, WEBP, MP4, MOV, WEBM." })
              next
            end
            media_type = ALLOWED_VIDEO_EXTS.include?(ext) ? 'video' : 'photo'
            stored_name = "#{Time.now.to_i}-#{SecureRandom.hex(4)}-#{orig_name}"
            dest_path = File.join(UPLOADS_DIR, stored_name)
            File.binwrite(dest_path, file_field.to_s)
            saved_url = "/uploads/#{stored_name}"
          end
        else
          body = parse_json_body(req)
          if body.nil?
            json_response(res, 400, { 'error' => 'Invalid upload payload' })
            next
          end
          title        = body['title'].to_s.strip
          part         = body['part'].to_s.strip
          category     = body['category'].to_s.strip
          media_type   = body['mediaType'].to_s.strip
          caption      = body['caption'].to_s.strip
          external_url = body['externalUrl'].to_s.strip
        end

        final_url = !saved_url.empty? ? saved_url : external_url
        if final_url.empty?
          json_response(res, 400, { 'error' => 'Please select a photo/video file or enter a valid video URL.' })
          next
        end

        part = 'part1' unless %w[part1 part2 part3].include?(part)
        media_type = 'photo' unless %w[photo video].include?(media_type)

        item = {
          'id' => "MED-#{SecureRandom.hex(4).upcase}",
          'title' => title.empty? ? 'One Film Showcase' : title,
          'part' => part,
          'category' => category.empty? ? 'pre-wedding' : category,
          'mediaType' => media_type,
          'url' => final_url,
          'caption' => caption,
          'isSample' => false,
          'createdAt' => Time.now.utc.iso8601
        }

        db['portfolio'] << item
        save_db(db)
        json_response(res, 201, { 'item' => item })

      elsif method == 'DELETE' && path =~ %r{\A/admin/media/([^/]+)\z}
        media_id = Regexp.last_match(1)
        item = db['portfolio'].find { |m| m['id'] == media_id }
        if item.nil?
          json_response(res, 404, { 'error' => 'Media item not found' })
          next
        end
        if item['url'].to_s.start_with?('/uploads/')
          file_path = File.join(UPLOADS_DIR, File.basename(item['url']))
          File.delete(file_path) if File.exist?(file_path)
        end
        db['portfolio'].reject! { |m| m['id'] == media_id }
        save_db(db)
        json_response(res, 200, { 'deleted' => media_id })

      elsif method == 'PUT' && path == '/admin/settings'
        body = parse_json_body(req)
        if body.nil?
          json_response(res, 400, { 'error' => 'Invalid JSON' })
          next
        end
        if body['whatsappNumber']
          wa = normalize_mobile(body['whatsappNumber'])
          settings['whatsappNumber'] = wa unless wa.empty?
        end
        settings['metaPixelId'] = body['metaPixelId'].to_s.strip if body.key?('metaPixelId')
        settings['brandName']   = body['brandName'].to_s.strip if body['brandName'] && !body['brandName'].to_s.strip.empty?
        settings['tagline']     = body['tagline'].to_s.strip if body['tagline']
        if body['newPassword'] && !body['newPassword'].to_s.strip.empty?
          settings['adminPasswordHash'] = sha256_hex(body['newPassword'].to_s.strip)
        end
        if body['services'].is_a?(Array)
          body['services'].each do |updated|
            svc = db['services'].find { |s| s['id'] == updated['id'] }
            next unless svc
            svc['turnaround']  = updated['turnaround'].to_s.strip if updated['turnaround']
            svc['description'] = updated['description'].to_s.strip if updated['description']
          end
        end
        save_db(db)
        safe_settings = settings.reject { |k, _| %w[adminPasswordHash sessionSecret].include?(k) }
        json_response(res, 200, { 'settings' => safe_settings, 'services' => db['services'] })

      else
        json_response(res, 404, { 'error' => 'Admin endpoint not found' })
      end
    else
      json_response(res, 404, { 'error' => 'API endpoint not found' })
    end
  rescue StandardError => e
    warn "[API ERROR] #{e.class}: #{e.message}\n#{e.backtrace.first(5).join("\n")}"
    json_response(res, 500, { 'error' => 'Server error occurred.' })
  end
end

server.mount('/api', ApiServlet, api_handler)

trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }

load_db
puts "One film.com server running at http://localhost:#{port}"
server.start
