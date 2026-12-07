-- Let editors upload short audio clips (e.g. the song for the radio game) next to photos.
update storage.buckets
  set file_size_limit = 10485760,
      allowed_mime_types = array[
        'image/jpeg', 'image/png', 'image/webp', 'image/gif',
        'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/aac',
        'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/webm'
      ]
  where id = 'quest-images';
