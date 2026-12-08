# People's Liberation Struggle Map (NOB)

An interactive web application displaying historical military units, battles, and territories from the People's Liberation Struggle (1941-1945) on an interactive Leaflet map.

## Features
Interactive map that lets you:
- Browse military units, divisions, brigades, corps, and detachments on an interactive map
- View campaign movements of some brigades in time animation
- View occupied and liberated territories
- Major battles and their tactical military maps


## Installation

### Prerequisites
- Node.js (v14 or higher)
- MySQL database

### Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/PeraZver/NOB.git
   cd NOB
   ```

2. Install Node.js dependencies:
   ```bash
   npm install
   ```

4. Configure database:
   Create a `.env` file in the root directory:
   ```env
   DB_HOST=localhost
   DB_USER=your_username
   DB_PASSWORD=your_password
   DB_NAME=nob
   PORT=3000
   ```

5. Start the MySQL80 network service

6. Start the server:
   ```bash
   npm start
   ```

7. Open in browser:
   Navigate to `http://localhost:3000`

## Technologies Used

### Frontend
- Leaflet.js: Interactive maps
- Marked.js: Markdown rendering
- Vanilla JavaScript: ES6 modules

### Backend
- Node.js: Runtime environment
- Express.js: Web framework
- MySQL: Database

# Historical references
- [znaci.org](znaci.org)
- [Deseti-korpus.com(archive)](https://web.archive.org/web/20160303162517/http://www.deseti-korpus.com/index.php?option=com_content&view=article&id=47&Itemid=28)
- [Antifasisticki Split - Ratna kronika](https://web.archive.org/web/20181201100801/http://www.ratnakronikasplita.com/impresum/uvod)
- [NOB Wikipedia Portal](https://sr.wikipedia.org/sr-el/%D0%9F%D0%BE%D1%80%D1%82%D0%B0%D0%BB:%D0%9D%D0%B0%D1%80%D0%BE%D0%B4%D0%BD%D0%BE%D0%BE%D1%81%D0%BB%D0%BE%D0%B1%D0%BE%D0%B4%D0%B8%D0%BB%D0%B0%D1%87%D0%BA%D0%B0_%D0%B1%D0%BE%D1%80%D0%B1%D0%B0)
- [Wiki - Partizanski odredi Hrvatske](https://sr.wikipedia.org/sr-el/%D0%9A%D0%B0%D1%82%D0%B5%D0%B3%D0%BE%D1%80%D0%B8%D1%98%D0%B0:%D0%9F%D0%B0%D1%80%D1%82%D0%B8%D0%B7%D0%B0%D0%BD%D1%81%D0%BA%D0%B8_%D0%BE%D0%B4%D1%80%D0%B5%D0%B4%D0%B8_%D0%B8%D0%B7_%D0%A5%D1%80%D0%B2%D0%B0%D1%82%D1%81%D0%BA%D0%B5)
