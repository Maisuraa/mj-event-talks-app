import os
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, request, render_template
import datetime

app = Flask(__name__)

# Constants
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION = datetime.timedelta(minutes=10)

# Global cache variables
_cached_data = None
_last_fetch_time = None

def fetch_and_parse_feed(force_refresh=False):
    global _cached_data, _last_fetch_time
    now = datetime.datetime.now()
    
    # Return cache if valid and not forced to refresh
    if not force_refresh and _cached_data is not None and _last_fetch_time is not None:
        if now - _last_fetch_time < CACHE_DURATION:
            return _cached_data, None
            
    try:
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AntigravityBigQueryReleaseNotesViewer/1.0'}
        )
        with urllib.request.urlopen(req, timeout=15) as response:
            xml_content = response.read()
            
        # Parse XML
        namespace = {'atom': 'http://www.w3.org/2005/Atom'}
        root = ET.fromstring(xml_content)
        
        # Metadata
        feed_title = root.find('atom:title', namespace)
        feed_title_text = feed_title.text if feed_title is not None else "BigQuery Release Notes"
        
        feed_updated = root.find('atom:updated', namespace)
        feed_updated_text = feed_updated.text if feed_updated is not None else ""
        
        entries = []
        for entry in root.findall('atom:entry', namespace):
            title = entry.find('atom:title', namespace)
            title_text = title.text if title is not None else ""
            
            id_elem = entry.find('atom:id', namespace)
            id_text = id_elem.text if id_elem is not None else ""
            
            updated = entry.find('atom:updated', namespace)
            updated_text = updated.text if updated is not None else ""
            
            link_elem = entry.find("atom:link[@rel='alternate']", namespace)
            link_href = link_elem.attrib.get('href') if link_elem is not None else ""
            
            content_elem = entry.find('atom:content', namespace)
            content_html = content_elem.text if content_elem is not None else ""
            
            entries.append({
                'title': title_text,
                'id': id_text,
                'updated': updated_text,
                'link': link_href,
                'content': content_html
            })
            
        data = {
            'feed_title': feed_title_text,
            'feed_updated': feed_updated_text,
            'entries': entries,
            'fetched_at': now.isoformat()
        }
        
        _cached_data = data
        _last_fetch_time = now
        return data, None
        
    except urllib.error.URLError as e:
        # Fallback to cache if network is down
        if _cached_data is not None:
            return _cached_data, f"Network issue: {str(e.reason if hasattr(e, 'reason') else e)}. Displaying last loaded data."
        return None, f"Network issue: Unable to fetch release notes from Google Cloud ({str(e.reason if hasattr(e, 'reason') else e)})."
    except Exception as e:
        if _cached_data is not None:
            return _cached_data, f"Parsing issue: {str(e)}. Displaying last loaded data."
        return None, f"Failed to retrieve and parse feed: {str(e)}"

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    data, warning = fetch_and_parse_feed(force_refresh=force_refresh)
    
    if data is None:
        return jsonify({'error': warning}), 500
        
    response = {
        'status': 'success',
        'data': data
    }
    if warning:
        response['warning'] = warning
        
    return jsonify(response)

if __name__ == '__main__':
    # Default to port 5000, can run locally
    app.run(debug=True, host='127.0.0.1', port=5000)
