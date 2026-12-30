# The theme versions main.css by its own Sass files only. Without this, a change to
# assets/css/main.scss keeps the same ?v= and browsers go on using the old styles.
module BustSiteCss
  private

  def file_contents
    directory ? super + File.read("assets/css/main.scss", encoding: "UTF-8") : super
  end
end

Jekyll::CacheBust::CacheDigester.prepend(BustSiteCss)
